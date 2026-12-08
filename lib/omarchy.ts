import { spawn } from "node:child_process";
import {
  copyFile,
  cp,
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join, resolve, sep } from "node:path";
import { unzipSync, zipSync } from "fflate";
import { parse as parseToml } from "smol-toml";
import { hasCommand } from "./image";
import { normalizePalette, paletteFromSeed } from "./palette-ops";
import { renderPreviewPng } from "./preview";
import { displayNameFor, isValidSlug, normalizeProject } from "./project";
import { generateThemeFiles } from "./generate";
import type { Palette } from "./palette";
import type {
  FontList,
  GeneratedFile,
  Issue,
  Mode,
  OmarchyInfo,
  Project,
  ThemeSummary,
  ValidationReport,
} from "./types";
import { FILE_TOGGLES } from "./types";
import { paletteOfColorsToml, validateFiles } from "./validate";

export interface Paths {
  home: string;
  omarchyPath: string;
  userThemes: string;
  stockThemes: string;
  stateCurrent: string;
  backups: string;
  appData: string;
  drafts: string;
  stateFile: string;
}

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".mkv", ".mov", ".m4v"]);
const GENERATED_PATHS = new Set([
  "colors.toml",
  "shell.toml",
  "shell.lock.toml",
  "hyprland.lua",
  "alacritty.toml",
  "kitty.conf",
  "ghostty.conf",
  "foot.ini",
  "btop.theme",
  "chromium.theme",
  "vscode.json",
  "neovim.lua",
  "keyboard.rgb",
  "light.mode",
  "preview.png",
  "zsh.toml",
  "starship.toml",
]);

function envHome(): string {
  return process.env.OTM_HOME || process.env.HOME || "";
}

export function getPaths(): Paths {
  const home = envHome();
  const omarchyPath = process.env.OMARCHY_PATH || "/usr/share/omarchy";
  const appData = join(home, ".config/omarchy/theme-maker");
  return {
    home,
    omarchyPath,
    userThemes: join(home, ".config/omarchy/themes"),
    stockThemes: join(omarchyPath, "themes"),
    stateCurrent: join(home, ".local/state/omarchy/current"),
    backups: join(home, ".config/omarchy/theme-backups"),
    appData,
    drafts: join(appData, "drafts"),
    stateFile: join(appData, "state.json"),
  };
}

export class ThemeMakerError extends Error {
  issues: Issue[];
  status: number;
  constructor(message: string, options: { issues?: Issue[]; status?: number } = {}) {
    super(message);
    this.name = "ThemeMakerError";
    this.issues = options.issues ?? [];
    this.status = options.status ?? 400;
  }
}

function assertThemeName(name: string): void {
  if (!isValidSlug(name)) {
    throw new ThemeMakerError(
      `"${name}" is not a usable theme name. Use lowercase letters, digits, dots, dashes, underscores and plus signs, starting with a letter or digit.`,
    );
  }
}

export function userThemePath(name: string): string {
  assertThemeName(name);
  const paths = getPaths();
  const target = resolve(paths.userThemes, name);
  if (!target.startsWith(resolve(paths.userThemes) + sep)) {
    throw new ThemeMakerError("Refusing a theme path outside ~/.config/omarchy/themes.");
  }
  return target;
}

/** The installed folder for a name: your copy first, then Omarchy's bundled copy. */
export function installedThemePath(name: string): string {
  assertThemeName(name);
  const paths = getPaths();
  const candidates = [userThemePath(name), resolve(paths.stockThemes, name)];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new ThemeMakerError(`Theme "${name}" is not installed.`, { status: 404 });
  const stock = resolve(paths.stockThemes) + sep;
  if (found !== userThemePath(name) && !found.startsWith(stock)) {
    throw new ThemeMakerError("Refusing a theme path outside the stock themes folder.");
  }
  return found;
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

async function listFiles(dir: string, depth = 2): Promise<string[]> {
  const out: string[] = [];
  const walk = async (current: string, prefix: string, level: number) => {
    if (level > depth) return;
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(join(current, entry.name), rel, level + 1);
      else out.push(rel);
    }
  };
  await walk(dir, "", 1);
  return out.sort();
}

function summaryOf(name: string, dir: string, source: "user" | "stock", files: string[]): ThemeSummary {
  const colorsFile = join(dir, "colors.toml");
  const hasColorsToml = existsSync(colorsFile);
  let palette: Palette | null = null;
  if (hasColorsToml) {
    try {
      palette = paletteOfColorsToml(readFileSync(colorsFile, "utf8"));
    } catch {
      palette = null;
    }
  }
  const fallback = paletteFromSeed({ mode: "dark", background: "#1b1b1b", foreground: "#e8e8e8", accent: "#7aa2f7" });
  const chosen = palette ?? fallback;
  const complete = palette && ["background", "foreground", "accent", "red", "green", "blue"].every((key) => Boolean((palette as unknown as Record<string, string>)[key]));
  return {
    name,
    displayName: displayNameFor(name),
    source,
    mode: palette?.mode ?? "unknown",
    background: chosen.background ?? fallback.background,
    foreground: chosen.foreground ?? fallback.foreground,
    accent: chosen.accent ?? fallback.accent,
    swatches: ["background", "foreground", "accent", "red", "yellow", "green", "cyan", "blue", "magenta"].map(
      (key) => (chosen as unknown as Record<string, string>)[key] ?? fallback[key as "background"],
    ),
    problem: !hasColorsToml
      ? "No colors.toml yet; Omarchy derives one from alacritty.toml when the theme has it."
      : !complete
        ? "colors.toml is incomplete."
        : null,
    hasColorsToml,
    files,
    cloned: existsSync(join(dir, ".git")),
  };
}

export async function listThemes(): Promise<ThemeSummary[]> {
  const paths = getPaths();
  const themes: ThemeSummary[] = [];
  for (const [dir, source] of [
    [paths.userThemes, "user"] as const,
    [paths.stockThemes, "stock"] as const,
  ]) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      if (entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (!(await isDirectory(full))) continue;
      themes.push(summaryOf(entry.name, full, source, await listFiles(full, 1)));
    }
  }
  themes.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return themes;
}

async function readFonts(): Promise<FontList> {
  const families = (args: string[]): Promise<string[]> =>
    new Promise((resolvePromise) => {
      const child = spawn("fc-list", args, { stdio: ["ignore", "pipe", "ignore"] });
      let buffer = "";
      child.stdout.on("data", (chunk) => {
        buffer += String(chunk);
      });
      child.on("error", () => resolvePromise([]));
      child.on("close", () => {
        const names = new Set<string>();
        for (const line of buffer.split("\n")) {
          const family = line.split(",")[0]?.trim();
          if (family) names.add(family);
        }
        resolvePromise([...names].sort((a, b) => a.localeCompare(b)));
      });
    });
  const [all, mono] = await Promise.all([families([":", "family"]), families([":spacing=100", "family"])]);
  return { ui: all.slice(0, 800), mono: mono.length ? mono.slice(0, 800) : all.slice(0, 800) };
}

export async function readInfo(): Promise<OmarchyInfo> {
  const paths = getPaths();
  const [version, themes, fonts, templates, rsvg, magick, luac, omarchyThemeSet, currentName] =
    await Promise.all([
      readOptional(join(paths.omarchyPath, "version")).then((v) => (v ?? "").trim()),
      listThemes(),
      readFonts(),
      readdir(join(paths.omarchyPath, "default/themed")).catch(() => [] as string[]),
      hasCommand("rsvg-convert"),
      hasCommand("magick"),
      hasCommand("luac"),
      hasCommand("omarchy-theme-set"),
      readOptional(join(paths.stateCurrent, "theme.name")),
    ]);
  return {
    version: version || "unknown",
    omarchyPath: paths.omarchyPath,
    userThemePath: paths.userThemes,
    stockThemePath: paths.stockThemes,
    currentTheme: (currentName ?? "").trim(),
    currentThemePath: join(paths.stateCurrent, "theme"),
    themes,
    templates: templates.filter((name) => name.endsWith(".tpl")).sort(),
    webThemeSurfaces: {
      note:
        "Omarchy 4 replaced Waybar, Walker, Mako and SwayOSD with its Quickshell bar, launcher, notifications and OSD. Their colors come from shell.toml, not separate CSS files.",
      legacy: ["waybar.css", "walker.css", "mako.ini", "swayosd.css"],
    },
    fonts,
    capabilities: { rsvg, magick, luac, omarchyThemeSet },
  };
}

export interface ReadThemeResult {
  name: string;
  path: string;
  project: Project;
  colorsToml: string;
  backgrounds: string[];
  shippedFiles: string[];
  generatedByApp: string[];
}

function readStyleFromFiles(project: Project, files: Record<string, string | null>): Project {
  const next = structuredClone(project);
  const shell = files["shell.toml"];
  if (shell) {
    try {
      const parsed = parseToml(shell) as Record<string, any>;
      if (parsed.bar?.["size-horizontal"]) next.style.shell.barHeight = Number(parsed.bar["size-horizontal"]) || next.style.shell.barHeight;
      if (parsed.font?.["base-size"]) next.style.shell.fontBaseSize = Number(parsed.font["base-size"]) || next.style.shell.fontBaseSize;
      if (parsed.spacing?.scale) next.style.shell.spacingScale = Number(parsed.spacing.scale) || next.style.shell.spacingScale;
      if (parsed.controls?.["normal-border-width"]) next.style.shell.borderWidth = Number(parsed.controls["normal-border-width"]) || next.style.shell.borderWidth;
    } catch {
      /* colors still load */
    }
  }
  const hypr = files["hyprland.lua"];
  if (hypr) {
    const number = (pattern: RegExp, fallback: number) => {
      const match = pattern.exec(hypr);
      return match ? Number(match[1]) : fallback;
    };
    next.style.hyprland.borderSize = number(/border_size\s*=\s*(\d+)/, next.style.hyprland.borderSize);
    next.style.hyprland.gapsIn = number(/gaps_in\s*=\s*(\d+)/, next.style.hyprland.gapsIn);
    next.style.hyprland.gapsOut = number(/gaps_out\s*=\s*(\d+)/, next.style.hyprland.gapsOut);
    next.style.hyprland.rounding = number(/rounding\s*=\s*(\d+)/, next.style.hyprland.rounding);
    next.style.hyprland.blur = /blur\s*=\s*\{[^}]*enabled\s*=\s*true/s.test(hypr);
    next.style.hyprland.shadow = /shadow\s*=\s*\{[^}]*enabled\s*=\s*true/s.test(hypr);
    next.style.hyprland.dimInactive = /dim_inactive\s*=\s*true/.test(hypr);
    const angle = /angle\s*=\s*(-?\d+)/.exec(hypr);
    if (angle) {
      next.style.hyprland.activeGradientAngle = Number(angle[1]);
      next.style.hyprland.inactiveGradientAngle = Number(angle[1]);
    }
    const opacity = /active_opacity\s*=\s*([0-9.]+)/.exec(hypr);
    if (opacity) next.style.hyprland.activeOpacity = Number(opacity[1]);
    const inactive = /inactive_opacity\s*=\s*([0-9.]+)/.exec(hypr);
    if (inactive) next.style.hyprland.inactiveOpacity = Number(inactive[1]);
  }
  const alacritty = files["alacritty.toml"];
  if (alacritty) {
    const family = /family\s*=\s*"([^"]+)"/.exec(alacritty);
    if (family) next.style.terminal.fontFamily = family[1];
    const size = /^\s*size\s*=\s*([0-9.]+)/m.exec(alacritty);
    if (size) next.style.terminal.fontSize = Number(size[1]);
    const opacity = /^\s*opacity\s*=\s*([0-9.]+)/m.exec(alacritty);
    if (opacity) next.style.terminal.opacity = Number(opacity[1]);
  }
  const kitty = files["kitty.conf"];
  if (kitty) {
    const family = /^font_family\s+(.+)$/m.exec(kitty);
    if (family) next.style.terminal.fontFamily = family[1].trim();
    const size = /^font_size\s+([0-9.]+)/m.exec(kitty);
    if (size) next.style.terminal.fontSize = Number(size[1]);
  }
  // Read zsh settings
  const zsh = files["zsh.toml"];
  if (zsh) {
    const ohMyZsh = /oh-my-zsh\.sh/.test(zsh) && !/Oh My Zsh \(disabled\)/.test(zsh);
    const autosuggestions = /zsh-autosuggestions\.zsh/.test(zsh) && !/disabled/.test(zsh.split('zsh-autosuggestions')[1]?.split('\n')[0] || '');
    const syntaxHighlighting = /zsh-syntax-highlighting\.zsh/.test(zsh) && !/disabled/.test(zsh.split('zsh-syntax-highlighting')[1]?.split('\n')[0] || '');
    const completions = /zsh-completions/.test(zsh) && !/disabled/.test(zsh.split('zsh-completions')[1]?.split('\n')[0] || '');
    const fzf = /fzf --zsh/.test(zsh) && !/disabled/.test(zsh.split('fzf')[1]?.split('\n')[0] || '');
    const zoxide = /zoxide init zsh/.test(zsh) && !/disabled/.test(zsh.split('zoxide')[1]?.split('\n')[0] || '');
    const histfileMatch = /HISTFILE="([^"]+)"/.exec(zsh);
    const histsizeMatch = /HISTSIZE=(\d+)/.exec(zsh);
    const savehistMatch = /SAVEHIST=(\d+)/.exec(zsh);
    const customAliasesMatch = /# Custom aliases\n([\s\S]*?)(?:\n# |\n$|$)/.exec(zsh);
    next.style.zsh.ohMyZsh = ohMyZsh;
    next.style.zsh.autosuggestions = autosuggestions;
    next.style.zsh.syntaxHighlighting = syntaxHighlighting;
    next.style.zsh.completions = completions;
    next.style.zsh.fzf = fzf;
    next.style.zsh.zoxide = zoxide;
    if (histfileMatch) next.style.zsh.histfile = histfileMatch[1];
    if (histsizeMatch) next.style.zsh.histsize = Number(histsizeMatch[1]);
    if (savehistMatch) next.style.zsh.savehist = Number(savehistMatch[1]);
    if (customAliasesMatch) next.style.zsh.customAliases = customAliasesMatch[1].trim();
  }
  // Read starship settings
  const starship = files["starship.toml"];
  if (starship) {
    const format = /format\s*=\s*"([^"]+)"/.exec(starship);
    const addNewline = /add_newline\s*=\s*(true|false)/.exec(starship);
    const commandTimeout = /command_timeout\s*=\s*(\d+)/.exec(starship);
    const successSymbol = /success_symbol\s*=\s*"([^"]+)"/.exec(starship);
    const errorSymbol = /error_symbol\s*=\s*"([^"]+)"/.exec(starship);
    const vicmdSymbol = /vicmd_symbol\s*=\s*"([^"]+)"/.exec(starship);
    const truncationLength = /truncation_length\s*=\s*(\d+)/.exec(starship);
    const truncationSymbol = /truncation_symbol\s*=\s*"([^"]+)"/.exec(starship);
    const repoRootStyle = /repo_root_style\s*=\s*"([^"]+)"/.exec(starship);
    const repoRootFormat = /repo_root_format\s*=\s*"([^"]+)"/.exec(starship);
    const gitBranchFormat = /\[git_branch\][\s\S]*?format\s*=\s*"([^"]+)"/.exec(starship);
    const gitBranchStyle = /\[git_branch\][\s\S]*?style\s*=\s*"([^"]+)"/.exec(starship);
    const gitStatusFormat = /\[git_status\][\s\S]*?format\s*=\s*"([^"]+)"/.exec(starship);
    const gitStatusStyle = /\[git_status\][\s\S]*?style\s*=\s*"([^"]+)"/.exec(starship);
    const ahead = /ahead\s*=\s*"([^"]+)"/.exec(starship);
    const diverged = /diverged\s*=\s*"([^"]+)"/.exec(starship);
    const behind = /behind\s*=\s*"([^"]+)"/.exec(starship);
    const conflicted = /conflicted\s*=\s*"([^"]+)"/.exec(starship);
    const upToDate = /up_to_date\s*=\s*"([^"]+)"/.exec(starship);
    const untracked = /untracked\s*=\s*"([^"]+)"/.exec(starship);
    const modified = /modified\s*=\s*"([^"]+)"/.exec(starship);
    const staged = /staged\s*=\s*"([^"]+)"/.exec(starship);
    
    if (format) next.style.starship.format = format[1];
    if (addNewline) next.style.starship.addNewline = addNewline[1] === "true";
    if (commandTimeout) next.style.starship.commandTimeout = Number(commandTimeout[1]);
    if (successSymbol) next.style.starship.character.successSymbol = successSymbol[1];
    if (errorSymbol) next.style.starship.character.errorSymbol = errorSymbol[1];
    if (vicmdSymbol) next.style.starship.character.vicmdSymbol = vicmdSymbol[1];
    if (truncationLength) next.style.starship.directory.truncationLength = Number(truncationLength[1]);
    if (truncationSymbol) next.style.starship.directory.truncationSymbol = truncationSymbol[1];
    if (repoRootStyle) next.style.starship.directory.repoRootStyle = repoRootStyle[1];
    if (repoRootFormat) next.style.starship.directory.repoRootFormat = repoRootFormat[1];
    if (gitBranchFormat) next.style.starship.gitBranch.format = gitBranchFormat[1];
    if (gitBranchStyle) next.style.starship.gitBranch.style = gitBranchStyle[1];
    if (gitStatusFormat) next.style.starship.gitStatus.format = gitStatusFormat[1];
    if (gitStatusStyle) next.style.starship.gitStatus.style = gitStatusStyle[1];
    if (ahead) next.style.starship.gitStatus.ahead = ahead[1];
    if (diverged) next.style.starship.gitStatus.diverged = diverged[1];
    if (behind) next.style.starship.gitStatus.behind = behind[1];
    if (conflicted) next.style.starship.gitStatus.conflicted = conflicted[1];
    if (upToDate) next.style.starship.gitStatus.upToDate = upToDate[1];
    if (untracked) next.style.starship.gitStatus.untracked = untracked[1];
    if (modified) next.style.starship.gitStatus.modified = modified[1];
    if (staged) next.style.starship.gitStatus.staged = staged[1];
  }
  return next;
}

export async function readTheme(name: string): Promise<ReadThemeResult> {
  assertThemeName(name);
  const dir = installedThemePath(name);

  const colorsToml = (await readOptional(join(dir, "colors.toml"))) ?? null;
  if (!colorsToml) {
    throw new ThemeMakerError(
      `"${name}" has no colors.toml, so there is no palette to edit. Duplicate a stock theme or make a new one.`,
      { status: 422 },
    );
  }
  const palette = paletteOfColorsToml(colorsToml);
  if (!palette) throw new ThemeMakerError(`"${name}"/colors.toml does not parse.`, { status: 422 });
  const normalized = normalizePalette(palette as unknown as Record<string, unknown>);
  // Keep every color the theme actually wrote; only fill the gaps.
  for (const key of Object.keys(palette) as (keyof Palette)[]) {
    const value = palette[key];
    if (typeof value === "string" && /^#[0-9a-f]{6}$/.test(value)) (normalized as any)[key] = value;
  }

  const shippedFiles = await listFiles(dir, 2);
  const toggles = { ...normalizeProject(null).files };
  for (const toggle of FILE_TOGGLES) {
    toggles[toggle.key] = shippedFiles.includes(toggle.path);
  }
  const base = normalizeProject({
    schemaVersion: 1,
    name,
    displayName: displayNameFor(name),
    description: "",
    palette: normalized,
    files: toggles,
  });
  const fileContents: Record<string, string | null> = {};
  for (const file of ["shell.toml", "hyprland.lua", "alacritty.toml", "kitty.conf", "ghostty.conf", "zsh.toml", "starship.toml"]) {
    fileContents[file] = await readOptional(join(dir, file));
  }
  const project = readStyleFromFiles(base, fileContents);
  const vscodeJson = await readOptional(join(dir, "vscode.json"));
  if (vscodeJson) {
    try {
      const descriptor = JSON.parse(vscodeJson) as { extension?: unknown };
      if (typeof descriptor.extension === "string") {
        project.style.vscodeExtension = descriptor.extension.slice(0, 160);
      }
    } catch {
      /* validation reports the broken file when it is opened */
    }
  }
  if (project.style.vscodeExtension) project.files.vscode = true;

  const manifest = await readOptional(join(dir, ".theme-maker.json"));
  let generatedByApp: string[] = [];
  if (manifest) {
    try {
      const parsed = JSON.parse(manifest);
      if (Array.isArray(parsed.generated)) generatedByApp = parsed.generated.filter((entry: unknown) => typeof entry === "string");
    } catch {
      /* optional */
    }
  }

  return {
    name,
    path: dir,
    project,
    colorsToml,
    backgrounds: await listBackgroundsIn(dir),
    shippedFiles,
    generatedByApp,
  };
}

/** Wallpapers of a saved user theme; empty for a theme the app has not written. */
export async function listBackgrounds(name: string): Promise<string[]> {
  assertThemeName(name);
  return listBackgroundsIn(userThemePath(name));
}

export async function listBackgroundsIn(dir: string): Promise<string[]> {
  const bgDir = join(dir, "backgrounds");
  let entries;
  try {
    entries = await readdir(bgDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((file) => {
      const ext = extname(file).toLowerCase();
      return IMAGE_EXT.has(ext) || VIDEO_EXT.has(ext);
    })
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function backupTheme(name: string, reason: string): Promise<string | null> {
  const paths = getPaths();
  const source = join(paths.userThemes, name);
  if (!(await isDirectory(source))) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const target = join(paths.backups, `${name}-${stamp}`);
  await mkdir(paths.backups, { recursive: true });
  await cp(source, target, {
    recursive: true,
    filter: (src) => !src.includes(`${sep}.git${sep}`) && basename(src) !== ".git",
  });
  const marker = join(target, ".theme-maker-backup.json");
  await writeFile(marker, JSON.stringify({ name, reason, at: new Date().toISOString() }, null, 2));
  await pruneBackups();
  return target;
}

async function pruneBackups(keep = 25): Promise<void> {
  const paths = getPaths();
  const entries = await readdir(paths.backups, { withFileTypes: true }).catch(() => []);
  const dirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const stale of dirs.slice(keep)) {
    await rm(join(paths.backups, stale), { recursive: true, force: true }).catch(() => {});
  }
}

async function atomicWrite(path: string, content: string | Uint8Array): Promise<void> {
  await mkdir(join(path, ".."), { recursive: true });
  const tmp = `${path}.otm-tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  await writeFile(tmp, content);
  await rename(tmp, path);
}

export async function generatePreviewFor(project: Project): Promise<Uint8Array | null> {
  const infoCapabilities = { rsvg: await hasCommand("rsvg-convert"), magick: await hasCommand("magick") };
  if (!infoCapabilities.rsvg && !infoCapabilities.magick) return null;
  try {
    const png = await renderPreviewPng(project);
    return new Uint8Array(png);
  } catch {
    return null;
  }
}

export interface SaveResult {
  ok: boolean;
  name: string;
  path: string;
  backup: string | null;
  report: ValidationReport;
  preview: boolean;
}

export interface SaveOptions {
  /** Allow overwriting a folder that came from a git clone. Off by default. */
  overwriteCloned?: boolean;
  /** Skip writing a new preview.png (used by fast draft iterations). */
  skipPreview?: boolean;
}

export async function saveTheme(rawProject: unknown, options: SaveOptions = {}): Promise<SaveResult> {
  const rawName =
    rawProject && typeof rawProject === "object" ? (rawProject as { name?: unknown }).name : undefined;
  if (typeof rawName === "string" && rawName && !isValidSlug(rawName)) {
    throw new ThemeMakerError(`"${rawName}" is not a usable theme name.`);
  }
  const project = normalizeProject(rawProject);
  assertThemeName(project.name);
  const paths = getPaths();
  const target = userThemePath(project.name);

  if (existsSync(target)) {
    const info = await lstat(target).catch(() => null);
    if (!info) throw new ThemeMakerError(`Cannot read ${target}.`, { status: 500 });
    if (info.isSymbolicLink()) {
      throw new ThemeMakerError(
        `"${project.name}" is a symlink to your working copy. Save the theme in that working copy instead; the app never writes through a symlink.`,
      );
    }
    if (existsSync(join(target, ".git")) && !options.overwriteCloned) {
      throw new ThemeMakerError(
        `"${project.name}" was installed from a git repository. Duplicate it to a new name and edit the copy, so the next theme update does not overwrite your work.`,
      );
    }
  }

  const files: GeneratedFile[] = generateThemeFiles(project);
  let hasPreview = false;
  if (project.files.preview && !options.skipPreview) {
    const png = await generatePreviewFor(project);
    if (png) {
      files.push({ path: "preview.png", content: png, kind: "png" });
      hasPreview = true;
    }
  }

  const report = await validateFiles(files, project.palette, project);
  if (!report.ok) {
    return { ok: false, name: project.name, path: target, backup: null, report, preview: false };
  }

  const backup = await backupTheme(project.name, "save");

  await mkdir(target, { recursive: true });
  const previousManifest = await readOptional(join(target, ".theme-maker.json"));
  let previouslyGenerated: string[] = [];
  if (previousManifest) {
    try {
      const parsed = JSON.parse(previousManifest);
      if (Array.isArray(parsed.generated)) previouslyGenerated = parsed.generated;
    } catch {
      /* ignore */
    }
  }

  const written: string[] = [];
  for (const file of files) {
    if (file.path === "colors.toml" || GENERATED_PATHS.has(file.path)) {
      await atomicWrite(join(target, file.path), file.content);
      written.push(file.path);
    }
  }

  for (const stale of previouslyGenerated) {
    if (stale === "colors.toml") continue;
    if (!GENERATED_PATHS.has(stale)) continue;
    if (written.includes(stale)) continue;
    await rm(join(target, stale), { force: true }).catch(() => {});
  }

  await atomicWrite(
    join(target, ".theme-maker.json"),
    `${JSON.stringify(
      {
        tool: "omarchy-theme-maker",
        schemaVersion: 1,
        generated: written,
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
  );

  await saveDraft(project);
  return { ok: true, name: project.name, path: target, backup, report, preview: hasPreview };
}

export async function deleteTheme(name: string): Promise<{ ok: true; backup: string | null }> {
  assertThemeName(name);
  const paths = getPaths();
  const target = userThemePath(name);
  if (!existsSync(target)) throw new ThemeMakerError(`"${name}" is not a user theme.`, { status: 404 });
  const info = await lstat(target).catch(() => null);
  if (info?.isSymbolicLink()) throw new ThemeMakerError("Refusing to delete a symlinked theme.");
  const current = (await readOptional(join(paths.stateCurrent, "theme.name")))?.trim();
  if (current === name) {
    throw new ThemeMakerError("This is the active theme. Switch to another theme first, then delete it.");
  }
  const backup = await backupTheme(name, "delete");
  await rm(target, { recursive: true, force: true });
  return { ok: true, backup };
}

export async function duplicateTheme(from: string, to: string): Promise<{ ok: true; path: string }> {
  assertThemeName(from);
  assertThemeName(to);
  if (from === to) throw new ThemeMakerError("Pick a different name for the copy.");
  const paths = getPaths();
  const source = [join(paths.userThemes, from), join(paths.stockThemes, from)].find((dir) => existsSync(dir));
  if (!source) throw new ThemeMakerError(`"${from}" is not installed.`, { status: 404 });
  const target = userThemePath(to);
  if (existsSync(target)) throw new ThemeMakerError(`"${to}" already exists.`);
  await mkdir(paths.userThemes, { recursive: true });
  await cp(source, target, {
    recursive: true,
    filter: (src) => !src.split(sep).includes(".git"),
  });
  await rm(join(target, ".git"), { recursive: true, force: true }).catch(() => {});
  return { ok: true, path: target };
}

export async function renameTheme(from: string, to: string): Promise<{ ok: true; name: string }> {
  assertThemeName(from);
  assertThemeName(to);
  if (from === to) throw new ThemeMakerError("The new name is the same as the old one.");
  const paths = getPaths();
  const source = join(paths.userThemes, from);
  if (!(await isDirectory(source))) {
    throw new ThemeMakerError(`"${from}" is not one of your themes, so it cannot be renamed.`, {
      status: 404,
    });
  }
  const current = (await readOptional(join(paths.stateCurrent, "theme.name")))?.trim();
  if (current === from) {
    throw new ThemeMakerError(
      "This is the active theme. Switch to another theme first, then rename it.",
    );
  }
  const target = userThemePath(to);
  if (existsSync(target)) throw new ThemeMakerError(`"${to}" already exists.`);
  await rename(source, target);
  const oldManifest = await readOptional(join(target, ".theme-maker.json"));
  if (oldManifest) {
    try {
      const parsed = JSON.parse(oldManifest);
      if (parsed && typeof parsed === "object") {
        parsed.name = to;
        await atomicWrite(join(target, ".theme-maker.json"), `${JSON.stringify(parsed, null, 2)}\n`);
      }
    } catch {
      /* the manifest is optional */
    }
  }
  await deleteDraft(from);
  return { ok: true, name: to };
}

export interface ApplyResult {
  ok: boolean;
  theme: string;
  previous: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  logPath: string;
}

function runCommand(command: string, args: string[], timeoutMs = 120_000): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      env: { ...process.env, OMARCHY_THEME_WAIT: process.env.OMARCHY_THEME_WAIT ?? "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), timeoutMs);
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
      if (stdout.length > 200_000) stdout = stdout.slice(-200_000);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
      if (stderr.length > 200_000) stderr = stderr.slice(-200_000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolvePromise({ code: -1, stdout, stderr: `${stderr}\n${error.message}` });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolvePromise({ code: code ?? -1, stdout, stderr });
    });
  });
}

async function readState(): Promise<{ previous: string; lastApplied: string; lastAppliedAt: string }> {
  const paths = getPaths();
  const raw = await readOptional(paths.stateFile);
  if (!raw) return { previous: "", lastApplied: "", lastAppliedAt: "" };
  try {
    const parsed = JSON.parse(raw);
    return {
      previous: typeof parsed.previous === "string" ? parsed.previous : "",
      lastApplied: typeof parsed.lastApplied === "string" ? parsed.lastApplied : "",
      lastAppliedAt: typeof parsed.lastAppliedAt === "string" ? parsed.lastAppliedAt : "",
    };
  } catch {
    return { previous: "", lastApplied: "", lastAppliedAt: "" };
  }
}

export async function applyTheme(name: string): Promise<ApplyResult> {
  assertThemeName(name);
  const paths = getPaths();
  const exists =
    existsSync(join(paths.userThemes, name)) || existsSync(join(paths.stockThemes, name));
  if (!exists) throw new ThemeMakerError(`"${name}" is not installed.`, { status: 404 });

  const state = await readState();
  const current = (await readOptional(join(paths.stateCurrent, "theme.name")))?.trim() ?? "";
  const result = await runCommand("omarchy-theme-set", [name]);
  const ok = result.code === 0;
  if (ok) {
    if (current && current !== name) state.previous = current;
    state.lastApplied = name;
    state.lastAppliedAt = new Date().toISOString();
    await mkdir(paths.appData, { recursive: true });
    await writeFile(paths.stateFile, `${JSON.stringify(state, null, 2)}\n`);
  }
  return {
    ok,
    theme: name,
    previous: state.previous,
    exitCode: result.code,
    stdout: result.stdout,
    stderr: result.stderr,
    logPath: join(paths.stateCurrent, "..", "theme-set.log"),
  };
}

export async function revertTheme(): Promise<ApplyResult> {
  const state = await readState();
  if (!state.previous) throw new ThemeMakerError("There is no previous theme recorded yet.");
  const result = await applyTheme(state.previous);
  if (result.ok) {
    state.previous = "";
    await writeFile(getPaths().stateFile, `${JSON.stringify(state, null, 2)}\n`);
  }
  return result;
}

export interface BackupEntry {
  name: string;
  path: string;
  at: string;
  reason: string;
}

export async function listBackups(): Promise<BackupEntry[]> {
  const paths = getPaths();
  const entries = await readdir(paths.backups, { withFileTypes: true }).catch(() => []);
  const out: BackupEntry[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const marker = await readOptional(join(paths.backups, entry.name, ".theme-maker-backup.json"));
    let at = "";
    let reason = "";
    try {
      const parsed = marker ? JSON.parse(marker) : {};
      at = typeof parsed.at === "string" ? parsed.at : "";
      reason = typeof parsed.reason === "string" ? parsed.reason : "";
    } catch {
      /* older backup */
    }
    out.push({ name: entry.name, path: join(paths.backups, entry.name), at, reason });
  }
  return out.sort((a, b) => b.name.localeCompare(a.name));
}

export async function restoreBackup(backupName: string): Promise<{ ok: true; theme: string }> {
  const paths = getPaths();
  if (basename(backupName) !== backupName || backupName.includes("..")) {
    throw new ThemeMakerError("Invalid backup name.");
  }
  const source = join(paths.backups, backupName);
  if (!(await isDirectory(source))) throw new ThemeMakerError("That backup does not exist.", { status: 404 });
  const match = /^(.+?)-\d{4}-\d{2}-\d{2}T/.exec(backupName);
  if (!match) throw new ThemeMakerError("That folder name does not carry a theme name.");
  const theme = match[1];
  assertThemeName(theme);
  const target = userThemePath(theme);
  await backupTheme(theme, "before-restore");
  await cp(source, target, { recursive: true, force: true });
  await rm(join(target, ".theme-maker-backup.json"), { force: true }).catch(() => {});
  return { ok: true, theme };
}

/* ---------------------------------------------------------------- drafts */

export async function saveDraft(project: Project): Promise<void> {
  const paths = getPaths();
  await mkdir(paths.drafts, { recursive: true });
  const file = join(paths.drafts, `${project.name}.json`);
  await atomicWrite(
    file,
    `${JSON.stringify({ ...project, savedAt: new Date().toISOString() }, null, 2)}\n`,
  );
}

export async function listDrafts(): Promise<{ name: string; savedAt: string }[]> {
  const paths = getPaths();
  const entries = await readdir(paths.drafts).catch(() => [] as string[]);
  const out: { name: string; savedAt: string }[] = [];
  for (const entry of entries) {
    if (!entry.endsWith(".json")) continue;
    const raw = await readOptional(join(paths.drafts, entry));
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      out.push({ name: String(parsed.name ?? entry.replace(/\.json$/, "")), savedAt: String(parsed.savedAt ?? "") });
    } catch {
      /* skip broken draft */
    }
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function readDraft(name: string): Promise<Project | null> {
  assertThemeName(name);
  const raw = await readOptional(join(getPaths().drafts, `${name}.json`));
  if (!raw) return null;
  try {
    return normalizeProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function deleteDraft(name: string): Promise<void> {
  assertThemeName(name);
  await rm(join(getPaths().drafts, `${name}.json`), { force: true });
}

/* ----------------------------------------------------------- backgrounds */

function sniffImage(data: Uint8Array): "image" | "video" | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8) return "image";
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return "image";
  if (data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) return "image";
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...Array.from(data.slice(start, start + length)));
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image";
  if (ascii(4, 4) === "ftyp") return "video";
  if (data[0] === 0x1a && data[1] === 0x45 && data[2] === 0xdf && data[3] === 0xa3) return "video";
  if (data[0] === 0x42 && data[1] === 0x4d) return "image";
  return null;
}

export async function addBackground(
  name: string,
  input: { filename: string; dataBase64: string },
): Promise<{ filename: string }> {
  assertThemeName(name);
  const target = userThemePath(name);
  if (!existsSync(join(target, "colors.toml"))) {
    throw new ThemeMakerError("Save the theme once before adding wallpapers.");
  }
  const data = Buffer.from(input.dataBase64.replace(/^data:[^;]+;base64,/, ""), "base64");
  if (!data.length) throw new ThemeMakerError("That file is empty.");
  if (data.length > 40 * 1024 * 1024) throw new ThemeMakerError("Wallpapers are limited to 40 MB.");
  const kind = sniffImage(new Uint8Array(data));
  if (!kind) throw new ThemeMakerError("That is not a JPEG, PNG, WebP, GIF, BMP, MP4 or WebM file.");

  const originalExt = extname(input.filename).toLowerCase();
  const ext =
    kind === "video"
      ? [".mp4", ".webm", ".mkv", ".mov", ".m4v"].includes(originalExt)
        ? originalExt
        : ".mp4"
      : [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"].includes(originalExt)
        ? originalExt
        : ".jpg";
  const base =
    basename(input.filename, originalExt)
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "wallpaper";

  const existing = await listBackgrounds(name);
  const numbers = existing
    .map((file) => /^(\d+)-/.exec(file)?.[1])
    .filter(Boolean)
    .map(Number);
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  let filename = `${next}-${base}${ext}`;
  let counter = 1;
  while (existing.includes(filename)) {
    filename = `${next}-${base}-${counter}${ext}`;
    counter++;
  }
  await mkdir(join(target, "backgrounds"), { recursive: true });
  await atomicWrite(join(target, "backgrounds", filename), data);
  return { filename };
}

export async function removeBackground(name: string, filename: string): Promise<void> {
  assertThemeName(name);
  if (basename(filename) !== filename || filename.includes("..")) {
    throw new ThemeMakerError("Invalid wallpaper name.");
  }
  const target = join(userThemePath(name), "backgrounds", filename);
  if (!existsSync(target)) throw new ThemeMakerError("That wallpaper is not in this theme.", { status: 404 });
  const paths = getPaths();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const backupDir = join(paths.backups, `${name}-wallpapers-${stamp}`);
  await mkdir(backupDir, { recursive: true });
  await copyFile(target, join(backupDir, filename));
  await rm(target, { force: true });
}

export async function reorderBackgrounds(name: string, order: string[]): Promise<string[]> {
  assertThemeName(name);
  const dir = join(userThemePath(name), "backgrounds");
  const existing = await listBackgrounds(name);
  if (order.length !== existing.length || !order.every((file) => existing.includes(file))) {
    throw new ThemeMakerError("The new order must list every wallpaper exactly once.");
  }
  const tempNames = order.map((file, index) => ({ file, temp: `.otm-tmp-${index}-${file}` }));
  for (const entry of tempNames) await rename(join(dir, entry.file), join(dir, entry.temp));
  const finalNames: string[] = [];
  for (const [index, entry] of tempNames.entries()) {
    const base = entry.file.replace(/^\d+-/, "");
    let final = `${index + 1}-${base}`;
    finalNames.push(final);
    await rename(join(dir, entry.temp), join(dir, final));
  }
  return finalNames;
}

/* -------------------------------------------------------------- export */

export function themeReadme(project: Project): string {
  return `# ${project.displayName}

${project.description || "An Omarchy theme."}

Make on ${new Date().toISOString().slice(0, 10)} with Omarchy Theme Maker.

## Install

\`\`\`bash
mkdir -p ~/.config/omarchy/themes
cp -r ${project.name} ~/.config/omarchy/themes/
omarchy theme set "${project.name}"
\`\`\`

Or push this folder to a git repository and install it with:

\`\`\`bash
omarchy theme install https://github.com/you/${project.name}.git
\`\`\`

The palette lives in \`colors.toml\`; Omarchy renders the terminals, shell,
btop, Neovim, VS Code, browser and boot splash from it. A file shipped beside
it replaces the generated one, so the extra files here are deliberate overrides.

Wallpapers belong in \`backgrounds/\`, named \`1-<name>.jpg\`, \`2-<name>.jpg\`,
and so on.
`;
}

export const LICENSE_TEXT = `MIT License

Copyright (c) ${new Date().getFullYear()} ${process.env.USER ?? "the theme author"}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export async function exportThemeZip(
  rawProject: unknown,
  options: { includeWallpapers?: boolean } = {},
): Promise<{ filename: string; data: Uint8Array }> {
  const project = normalizeProject(rawProject);
  assertThemeName(project.name);
  const files: Record<string, Uint8Array> = {};
  const encoder = new TextEncoder();
  const generated = generateThemeFiles(project);
  for (const file of generated) {
    files[`${project.name}/${file.path}`] =
      typeof file.content === "string" ? encoder.encode(file.content) : file.content;
  }
  if (project.files.preview) {
    const png = await generatePreviewFor(project);
    if (png) files[`${project.name}/preview.png`] = png;
  }
  files[`${project.name}/README.md`] = encoder.encode(themeReadme(project));
  files[`${project.name}/LICENSE`] = encoder.encode(LICENSE_TEXT);
  files[`${project.name}/.gitignore`] = encoder.encode(".theme-maker.json\n");

  if (options.includeWallpapers !== false) {
    const target = join(getPaths().userThemes, project.name);
    for (const wallpaper of await listBackgrounds(project.name).catch(() => [] as string[])) {
      try {
        files[`${project.name}/backgrounds/${wallpaper}`] = new Uint8Array(await readFile(join(target, "backgrounds", wallpaper)));
      } catch {
        /* skip unreadable wallpaper */
      }
    }
  }

  const zipped = zipSync(files, { level: 6 });
  return { filename: `${project.name}.zip`, data: zipped };
}

/* -------------------------------------------------------------- import */

const MAX_IMPORT_BYTES = 60 * 1024 * 1024;
const MAX_IMPORT_FILES = 2000;

export async function importThemeZip(
  dataBase64: string,
  requestedName?: string,
): Promise<{ ok: true; name: string; files: number; backup: string | null }> {
  const data = Buffer.from(dataBase64.replace(/^data:[^;]+;base64,/, ""), "base64");
  if (!data.length) throw new ThemeMakerError("The archive is empty.");
  if (data.length > MAX_IMPORT_BYTES) throw new ThemeMakerError("The archive is larger than 60 MB.");

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(data));
  } catch {
    throw new ThemeMakerError("That is not a readable zip archive.");
  }
  const names = Object.keys(entries);
  if (names.length > MAX_IMPORT_FILES) throw new ThemeMakerError("The archive has too many files.");
  let total = 0;
  for (const name of names) total += entries[name].length;
  if (total > MAX_IMPORT_BYTES) throw new ThemeMakerError("The archive expands past 60 MB.");

  const safe: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(entries)) {
    const normalized = name.replace(/\\/g, "/");
    if (normalized.startsWith("/") || normalized.split("/").some((part) => part === "..")) {
      throw new ThemeMakerError(`The archive contains an unsafe path: ${name}`);
    }
    if (normalized.includes(".git/") || normalized.endsWith(".git")) continue;
    if (normalized.endsWith("/.theme-maker.json")) continue;
    safe[normalized] = content;
  }

  const withColors = Object.keys(safe).filter((name) => name.endsWith("colors.toml") || name === "colors.toml");
  if (!withColors.length) throw new ThemeMakerError("The archive has no colors.toml, so it is not an Omarchy theme.");
  const colorsPath = withColors.sort((a, b) => a.split("/").length - b.split("/").length)[0];
  const prefix = colorsPath === "colors.toml" ? "" : colorsPath.slice(0, -"colors.toml".length);
  const name = isValidSlug(requestedName ?? "")
    ? (requestedName as string)
    : isValidSlug(basename(prefix.replace(/\/$/, "")))
      ? basename(prefix.replace(/\/$/, ""))
      : "imported-theme";

  const target = userThemePath(name);
  const backup = existsSync(target) ? await backupTheme(name, "import") : null;
  if (existsSync(target)) await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });

  let count = 0;
  for (const [entryName, content] of Object.entries(safe)) {
    if (!entryName.startsWith(prefix)) continue;
    const relative = entryName.slice(prefix.length);
    if (!relative || relative.endsWith("/")) continue;
    if (relative.split("/").length > 2) continue; // backgrounds only one level deep
    if (relative.startsWith(".") && relative !== ".gitignore") continue;
    const filePath = join(target, relative);
    if (!resolve(filePath).startsWith(resolve(target) + sep)) {
      throw new ThemeMakerError(`The archive tried to write outside the theme: ${entryName}`);
    }
    await mkdir(join(filePath, ".."), { recursive: true });
    await writeFile(filePath, content);
    count++;
  }
  return { ok: true, name, files: count, backup };
}

/* ------------------------------------------------------------------ misc */

export async function readColorsFile(path: string): Promise<{ content: string }> {
  const resolved = resolve(path);
  if (!resolved.endsWith("colors.toml")) throw new ThemeMakerError("Import a colors.toml file.");
  const content = await readFile(resolved, "utf8");
  if (content.length > 200_000) throw new ThemeMakerError("That colors.toml is unreasonably large.");
  return { content };
}

export function modeOf(palette: Palette): Mode {
  return palette.mode;
}
