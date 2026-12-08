import { paletteFromSeed } from "./palette-ops";
import type { Palette } from "./palette";
import type {
  FileToggleKey,
  FileToggles,
  Mode,
  Project,
  StyleSettings,
  ZshStyle,
  StarshipStyle,
} from "./types";
import { FILE_TOGGLES } from "./types";

export function defaultFiles(): FileToggles {
  const files = {} as FileToggles;
  for (const toggle of FILE_TOGGLES) files[toggle.key] = toggle.key === "preview";
  return files;
}

/**
 * Defaults mirror Omarchy's own look, so enabling one file never changes
 * something the user did not ask for.
 */
export function defaultStyle(): StyleSettings {
  return {
    terminal: { fontFamily: "", fontSize: 9, opacity: 1 },
    shell: { barHeight: 26, fontBaseSize: 12, spacingScale: 1, borderWidth: 1 },
    hyprland: {
      borderSize: 2,
      activeGradientAngle: 45,
      inactiveGradientAngle: 45,
      gapsIn: 5,
      gapsOut: 10,
      rounding: 0,
      blur: false,
      blurSize: 6,
      blurPasses: 2,
      shadow: false,
      shadowRange: 12,
      dimInactive: false,
      dimStrength: 0.15,
      activeOpacity: 1,
      inactiveOpacity: 1,
    },
    vscodeExtension: "",
    neovim: true,
    zsh: {
      ohMyZsh: true,
      autosuggestions: true,
      syntaxHighlighting: true,
      completions: true,
      fzf: true,
      zoxide: true,
      customAliases: "",
      histfile: "",
      histsize: 50000,
      savehist: 50000,
    },
    starship: {
      format: "[$directory$git_branch$git_status]($style)$character",
      addNewline: true,
      commandTimeout: 200,
      character: {
        successSymbol: "[❯](bold cyan)",
        errorSymbol: "[✗](bold cyan)",
        vicmdSymbol: "[❮](bold cyan)",
      },
      directory: {
        truncationLength: 2,
        truncationSymbol: "…/",
        repoRootStyle: "bold cyan",
        repoRootFormat: "[$repo_root]($repo_root_style)[$path]($style)[$read_only]($read_only_style) ",
      },
      gitBranch: {
        format: "[$branch]($style) ",
        style: "italic cyan",
      },
      gitStatus: {
        format: "[$all_status]($style)",
        style: "cyan",
        ahead: "⇡${count} ",
        diverged: "⇕⇡${ahead_count}⇣${behind_count} ",
        behind: "⇣${count} ",
        conflicted: " ",
        upToDate: " ",
        untracked: "? ",
        modified: " ",
        staged: "",
      },
    },
  };
}

export function createProject(name = "my-theme", mode: Mode = "dark", palette?: Palette): Project {
  const chosen =
    palette ??
    paletteFromSeed(
      mode === "dark"
        ? { mode, background: "#16181d", foreground: "#e8e4da", accent: "#7aa2f7" }
        : { mode, background: "#f6f1e6", foreground: "#2b2822", accent: "#9a5b33" },
    );
  return {
    schemaVersion: 1,
    name,
    displayName: displayNameFor(name),
    description: "",
    palette: chosen,
    style: defaultStyle(),
    files: defaultFiles(),
  };
}

export function displayNameFor(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._+-]+/g, "-")
    .replace(/^[^a-z0-9]+/, "")
    .replace(/-+/g, "-")
    .replace(/-+$/, "")
    .slice(0, 64);
}

export const SLUG_RE = /^[a-z0-9][a-z0-9._+-]*$/;

export function isValidSlug(value: string): boolean {
  return SLUG_RE.test(value) && value.length <= 64 && !value.includes("..");
}

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const str = (value: unknown, fallback: string, max = 200): string =>
  typeof value === "string" ? value.slice(0, max) : fallback;

const zshStyleDefaults = defaultStyle().zsh;
const starshipStyleDefaults = defaultStyle().starship;

function normalizeZshStyle(input: unknown): ZshStyle {
  const base = zshStyleDefaults;
  if (!input || typeof input !== "object") return base;
  const obj = input as Record<string, unknown>;
  return {
    ohMyZsh: bool(obj.ohMyZsh, base.ohMyZsh),
    autosuggestions: bool(obj.autosuggestions, base.autosuggestions),
    syntaxHighlighting: bool(obj.syntaxHighlighting, base.syntaxHighlighting),
    completions: bool(obj.completions, base.completions),
    fzf: bool(obj.fzf, base.fzf),
    zoxide: bool(obj.zoxide, base.zoxide),
    customAliases: str(obj.customAliases, base.customAliases, 5000),
    histfile: str(obj.histfile, base.histfile, 200),
    histsize: clampNumber(obj.histsize, 1000, 1000000, base.histsize),
    savehist: clampNumber(obj.savehist, 1000, 1000000, base.savehist),
  };
}

function normalizeStarshipStyle(input: unknown): StarshipStyle {
  const base = starshipStyleDefaults;
  if (!input || typeof input !== "object") return base;
  const obj = input as Record<string, unknown>;
  
  const character = (obj.character ?? {}) as Record<string, unknown>;
  const directory = (obj.directory ?? {}) as Record<string, unknown>;
  const gitBranch = (obj.gitBranch ?? {}) as Record<string, unknown>;
  const gitStatus = (obj.gitStatus ?? {}) as Record<string, unknown>;

  return {
    format: str(obj.format, base.format, 500),
    addNewline: bool(obj.addNewline, base.addNewline),
    commandTimeout: clampNumber(obj.commandTimeout, 10, 10000, base.commandTimeout),
    character: {
      successSymbol: str(character.successSymbol, base.character.successSymbol, 100),
      errorSymbol: str(character.errorSymbol, base.character.errorSymbol, 100),
      vicmdSymbol: str(character.vicmdSymbol, base.character.vicmdSymbol, 100),
    },
    directory: {
      truncationLength: clampNumber(directory.truncationLength, 0, 20, base.directory.truncationLength),
      truncationSymbol: str(directory.truncationSymbol, base.directory.truncationSymbol, 20),
      repoRootStyle: str(directory.repoRootStyle, base.directory.repoRootStyle, 100),
      repoRootFormat: str(directory.repoRootFormat, base.directory.repoRootFormat, 500),
    },
    gitBranch: {
      format: str(gitBranch.format, base.gitBranch.format, 200),
      style: str(gitBranch.style, base.gitBranch.style, 100),
    },
    gitStatus: {
      format: str(gitStatus.format, base.gitStatus.format, 200),
      style: str(gitStatus.style, base.gitStatus.style, 100),
      ahead: str(gitStatus.ahead, base.gitStatus.ahead, 50),
      diverged: str(gitStatus.diverged, base.gitStatus.diverged, 50),
      behind: str(gitStatus.behind, base.gitStatus.behind, 50),
      conflicted: str(gitStatus.conflicted, base.gitStatus.conflicted, 50),
      upToDate: str(gitStatus.upToDate, base.gitStatus.upToDate, 50),
      untracked: str(gitStatus.untracked, base.gitStatus.untracked, 50),
      modified: str(gitStatus.modified, base.gitStatus.modified, 50),
      staged: str(gitStatus.staged, base.gitStatus.staged, 50),
    },
  };
}

/** Clamp and fill a project read from disk, a draft or the browser. */
export function normalizeProject(raw: unknown): Project {
  const base = createProject();
  if (!raw || typeof raw !== "object") return base;
  const candidate = raw as Partial<Project>;

  const name = isValidSlug(str(candidate.name, "my-theme", 64)) ? str(candidate.name, "my-theme", 64) : "my-theme";
  const styleIn = (candidate.style ?? {}) as Partial<StyleSettings>;
  const terminal = (styleIn.terminal ?? {}) as Partial<StyleSettings["terminal"]>;
  const shell = (styleIn.shell ?? {}) as Partial<StyleSettings["shell"]>;
  const hypr = (styleIn.hyprland ?? {}) as Partial<StyleSettings["hyprland"]>;

  const files = { ...base.files };
  if (candidate.files && typeof candidate.files === "object") {
    for (const toggle of FILE_TOGGLES) {
      const key = toggle.key as FileToggleKey;
      files[key] = bool((candidate.files as Record<string, unknown>)[key], base.files[key]);
    }
  }

  const zshIn = (styleIn.zsh ?? {}) as Partial<StyleSettings["zsh"]>;
  const starshipIn = (styleIn.starship ?? {}) as Partial<StyleSettings["starship"]>;

  const project: Project = {
    schemaVersion: 1,
    name,
    displayName: str(candidate.displayName, displayNameFor(name), 80).trim() || displayNameFor(name),
    description: str(candidate.description, "", 500).trim(),
    palette: paletteFromSeed({ mode: "dark", background: "#16181d", foreground: "#e8e4da", accent: "#7aa2f7" }),
    style: {
      terminal: {
        fontFamily: str(terminal.fontFamily, "", 120).replace(/["\n\r;]/g, "").trim(),
        fontSize: Math.round(clampNumber(terminal.fontSize, 6, 28, 9) * 2) / 2,
        opacity: Math.round(clampNumber(terminal.opacity, 0.5, 1, 1) * 100) / 100,
      },
      shell: {
        barHeight: Math.round(clampNumber(shell.barHeight, 18, 64, 26)),
        fontBaseSize: Math.round(clampNumber(shell.fontBaseSize, 8, 24, 12)),
        spacingScale: Math.round(clampNumber(shell.spacingScale, 0.7, 1.6, 1) * 100) / 100,
        borderWidth: Math.round(clampNumber(shell.borderWidth, 0, 4, 1)),
      },
      hyprland: {
        borderSize: Math.round(clampNumber(hypr.borderSize, 0, 8, 2)),
        activeGradientAngle: Math.round(clampNumber(hypr.activeGradientAngle, -180, 180, 45)),
        inactiveGradientAngle: Math.round(clampNumber(hypr.inactiveGradientAngle, -180, 180, 45)),
        gapsIn: Math.round(clampNumber(hypr.gapsIn, 0, 40, 5)),
        gapsOut: Math.round(clampNumber(hypr.gapsOut, 0, 60, 10)),
        rounding: Math.round(clampNumber(hypr.rounding, 0, 30, 0)),
        blur: bool(hypr.blur, false),
        blurSize: Math.round(clampNumber(hypr.blurSize, 1, 20, 6)),
        blurPasses: Math.round(clampNumber(hypr.blurPasses, 1, 6, 2)),
        shadow: bool(hypr.shadow, false),
        shadowRange: Math.round(clampNumber(hypr.shadowRange, 0, 60, 12)),
        dimInactive: bool(hypr.dimInactive, false),
        dimStrength: Math.round(clampNumber(hypr.dimStrength, 0, 1, 0.15) * 100) / 100,
        activeOpacity: Math.round(clampNumber(hypr.activeOpacity, 0.5, 1, 1) * 100) / 100,
        inactiveOpacity: Math.round(clampNumber(hypr.inactiveOpacity, 0.5, 1, 1) * 100) / 100,
      },
      vscodeExtension: str(styleIn.vscodeExtension, "", 160).replace(/[^a-zA-Z0-9._-]/g, ""),
      neovim: bool(styleIn.neovim, true),
      zsh: normalizeZshStyle(zshIn),
      starship: normalizeStarshipStyle(starshipIn),
    },
    files,
  };

  if (candidate.palette && typeof candidate.palette === "object") {
    const p = candidate.palette as Record<string, unknown>;
    const mode: Mode = p.mode === "light" ? "light" : "dark";
    project.palette = paletteFromSeed({
      mode,
      background: typeof p.background === "string" ? p.background : "#16181d",
      foreground: typeof p.foreground === "string" ? p.foreground : "#e8e4da",
      accent: typeof p.accent === "string" ? p.accent : "#7aa2f7",
    });
  }

  return project;
}
