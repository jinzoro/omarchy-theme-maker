import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse as parseToml } from "smol-toml";
import { isHex } from "./color";
import { PALETTE_FIELDS, COLOR_KEYS, PALETTE_KEYS } from "./palette";
import { validatePalette } from "./palette-ops";
import type { Palette } from "./palette";
import type { GeneratedFile, Issue, Project, ValidationReport } from "./types";

const PLACEHOLDER_RE = /\{\{[^}]*\}\}/;

export function validateColorsToml(content: string): Issue[] {
  const issues: Issue[] = [];
  let parsed: Record<string, unknown>;
  try {
    parsed = parseToml(content) as Record<string, unknown>;
  } catch (error) {
    return [
      {
        severity: "error",
        file: "colors.toml",
        code: "toml.syntax",
        message: `colors.toml does not parse as TOML: ${(error as Error).message.split("\n")[0]}`,
      },
    ];
  }
  for (const key of COLOR_KEYS) {
    const value = parsed[key];
    if (value === undefined) {
      issues.push({
        severity: "error",
        file: "colors.toml",
        key,
        code: "colors.missing-key",
        message: `colors.toml is missing ${key}; Omarchy's templates need every palette key.`,
      });
    } else if (typeof value !== "string" || !isHex(value)) {
      issues.push({
        severity: "error",
        file: "colors.toml",
        key,
        code: "colors.bad-value",
        message: `${key} must be a quoted #rrggbb color, not ${JSON.stringify(value)}.`,
      });
    }
  }
  if (parsed.mode !== "dark" && parsed.mode !== "light") {
    issues.push({
      severity: "error",
      file: "colors.toml",
      key: "mode",
      code: "colors.mode",
      message: 'colors.toml needs mode = "dark" or mode = "light".',
    });
  }
  const unknown = Object.keys(parsed).filter(
    (key) => !(PALETTE_KEYS as readonly string[]).includes(key) && key !== "icon_mark",
  );
  for (const key of unknown) {
    issues.push({
      severity: "warning",
      file: "colors.toml",
      key,
      code: "colors.unknown-key",
      message: `${key} is not a palette key Omarchy reads, so it will be carried along unused.`,
    });
  }
  return issues;
}

export function paletteOfColorsToml(content: string): Palette | null {
  try {
    const parsed = parseToml(content) as Record<string, unknown>;
    const palette = {} as Palette;
    palette.mode = parsed.mode === "light" ? "light" : "dark";
    for (const key of COLOR_KEYS) {
      const value = parsed[key];
      if (typeof value === "string" && isHex(value)) palette[key] = value.toLowerCase();
    }
    if (typeof parsed.icon_mark === "string" && isHex(parsed.icon_mark)) {
      palette.icon_mark = parsed.icon_mark.toLowerCase();
    }
    return palette;
  } catch {
    return null;
  }
}

function balanced(content: string, open: string, close: string): boolean {
  let depth = 0;
  let inString: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const next = content[i + 1];
    if (inLineComment) {
      if (char === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (char === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      if (char === "\\") {
        i++;
        continue;
      }
      if (char === inString) inString = null;
      continue;
    }
    if (char === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (char === "-" && next === "-") {
      inLineComment = true;
      i++;
      continue;
    }
    if (char === "#") {
      inLineComment = true;
      continue;
    }
    if (char === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      inString = char;
      continue;
    }
    if (char === open) depth++;
    if (char === close) depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

function luaSyntax(content: string): string | null {
  if (!balanced(content, "{", "}")) return "unbalanced braces";
  if (!balanced(content, "(", ")")) return "unbalanced parentheses";
  if (PLACEHOLDER_RE.test(content)) return "an unsubstituted {{ template }} placeholder remains";
  if (/\breturn\s*$/.test(content.trim())) return "file ends in a bare return";
  return null;
}

async function luacCheck(content: string): Promise<string | null> {
  const dir = await mkdtemp(join(tmpdir(), "otm-lua-"));
  const file = join(dir, "check.lua");
  try {
    await writeFile(file, content, "utf8");
    return await new Promise((resolve) => {
      const child = spawn("luac", ["-p", file], { stdio: ["ignore", "ignore", "pipe"] });
      let stderr = "";
      child.stderr.on("data", (chunk) => {
        stderr += String(chunk);
      });
      child.on("error", () => resolve(null));
      child.on("close", (code) =>
        resolve(code === 0 ? null : stderr.trim().split("\n").slice(0, 2).join(" ")),
      );
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function cssCheck(content: string): string | null {
  if (PLACEHOLDER_RE.test(content)) return "an unsubstituted {{ template }} placeholder remains";
  if (!balanced(content, "{", "}")) return "unbalanced braces";
  if (/;;/.test(content)) return "an empty declaration";
  return null;
}

function lineCheck(
  content: string,
  kind: "kitty" | "ghostty" | "btop" | "foot" | "chromium" | "rgb",
): string | null {
  if (PLACEHOLDER_RE.test(content)) return "an unsubstituted {{ template }} placeholder remains";
  if (kind === "chromium") {
    const match = /^(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(content.trim());
    if (!match) return "chromium.theme must be r,g,b (it holds the RGB triplet, not a hex color)";
    if (match.slice(1).some((part) => Number(part) > 255)) return "an RGB channel is over 255";
    return null;
  }
  if (kind === "rgb") {
    if (!/^[0-9a-fA-F]{6}$/.test(content.trim())) return "keyboard.rgb must be a bare 6-digit hex color";
    return null;
  }
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    if (kind === "btop") {
      if (!/^theme\[[a-z0-9_]+\]="?#?[0-9a-fA-F]{6}"?$/.test(line)) return `unexpected btop line: ${line}`;
      continue;
    }
    if (kind === "ghostty") {
      if (!/^[a-z0-9-]+\s*=\s*\S.*$/.test(line) && !/^[a-z0-9-]+\s*=\s*$/.test(line)) {
        return `unexpected ghostty line: ${line}`;
      }
      continue;
    }
    if (kind === "kitty") {
      if (!/^[a-z0-9_]+\s+\S+/.test(line)) return `unexpected kitty line: ${line}`;
      continue;
    }
    if (kind === "foot") {
      if (/^\[[a-z-]+\]$/.test(line)) continue;
      if (/^[a-z0-9-]+=[^\s].*$/.test(line)) continue;
      return `unexpected foot line: ${line}`;
    }
  }
  return null;
}

export async function validateFiles(
  files: GeneratedFile[],
  palette?: Palette,
  project?: Project,
): Promise<ValidationReport> {
  const issues: Issue[] = [];
  if (palette) issues.push(...validatePalette(palette));
  if (project?.files.vscode && !project.style.vscodeExtension) {
    issues.push({
      severity: "warning",
      file: "vscode.json",
      code: "vscode.extension-missing",
      message:
        "VS Code is enabled but no extension is set, so no vscode.json is written. Set publisher.name in Style, or turn the toggle off.",
    });
  }

  for (const file of files) {
    if (file.path.includes("..") || file.path.startsWith("/")) {
      issues.push({
        severity: "error",
        file: file.path,
        code: "path.unsafe",
        message: `${file.path} is not a relative path inside the theme.`,
      });
      continue;
    }
    if (typeof file.content !== "string") continue;
    const content = file.content;

    if (file.kind === "toml") {
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = parseToml(content) as Record<string, unknown>;
      } catch (error) {
        issues.push({
          severity: "error",
          file: file.path,
          code: "toml.syntax",
          message: `${file.path} does not parse as TOML: ${(error as Error).message.split("\n")[0]}`,
        });
      }
      if (PLACEHOLDER_RE.test(content)) {
        issues.push({
          severity: "error",
          file: file.path,
          code: "template.placeholder",
          message: `${file.path} still contains a {{ template }} placeholder.`,
        });
      }
      if (file.path === "colors.toml") issues.push(...validateColorsToml(content).filter((issue) => issue.severity === "error"));
      if (parsed && file.path === "shell.toml") {
        for (const section of ["bar", "font", "spacing", "popups", "lock", "launcher", "notifications"]) {
          if (!parsed[section]) {
            issues.push({
              severity: "warning",
              file: file.path,
              key: section,
              code: "shell.missing-section",
              message: `shell.toml has no [${section}] section; Omarchy falls back to its defaults there.`,
            });
          }
        }
      }
      if (parsed && file.path === "shell.lock.toml") {
        if (parsed.lock && typeof parsed.lock === "object") {
          issues.push({
            severity: "warning",
            file: file.path,
            code: "shell.section-header",
            message:
              "shell.lock.toml is a section override; a [lock] header is stripped, but keeping the keys bare is clearer.",
          });
        }
      }
    } else if (file.kind === "json") {
      try {
        const parsed = JSON.parse(content);
        if (file.path === "vscode.json") {
          if (typeof parsed?.name !== "string" || typeof parsed?.extension !== "string" || !parsed.extension) {
            issues.push({
              severity: "error",
              file: file.path,
              code: "vscode.shape",
              message: "vscode.json needs a non-empty name and extension.",
            });
          }
        }
      } catch (error) {
        issues.push({
          severity: "error",
          file: file.path,
          code: "json.syntax",
          message: `${file.path} does not parse as JSON: ${(error as Error).message}`,
        });
      }
    } else if (file.kind === "lua") {
      const basic = luaSyntax(content);
      if (basic) {
        issues.push({
          severity: "error",
          file: file.path,
          code: "lua.syntax",
          message: `${file.path} has ${basic}.`,
        });
      } else {
        const compiled = await luacCheck(content);
        if (compiled) {
          issues.push({
            severity: "error",
            file: file.path,
            code: "lua.compile",
            message: `${file.path} does not compile: ${compiled}`,
          });
        }
      }
    } else if (file.kind === "css") {
      const problem = cssCheck(content);
      if (problem) {
        issues.push({ severity: "error", file: file.path, code: "css.syntax", message: `${file.path} has ${problem}.` });
      }
    } else if (["kitty", "ghostty", "btop", "foot", "chromium", "text"].includes(file.kind)) {
      if (file.path === "chromium.theme") {
        const problem = lineCheck(content, "chromium");
        if (problem) issues.push({ severity: "error", file: file.path, code: "chromium.format", message: problem });
      } else if (file.path === "keyboard.rgb") {
        const problem = lineCheck(content, "rgb");
        if (problem) issues.push({ severity: "error", file: file.path, code: "rgb.format", message: problem });
      } else {
        const kind = file.path === "kitty.conf" ? "kitty" : file.path === "ghostty.conf" ? "ghostty" : file.path === "btop.theme" ? "btop" : file.path === "foot.ini" ? "foot" : null;
        if (kind) {
          const problem = lineCheck(content, kind);
          if (problem) {
            issues.push({ severity: "error", file: file.path, code: `${kind}.format`, message: `${file.path}: ${problem}` });
          }
        }
      }
    }
    if (/\u0000/.test(content)) {
      issues.push({
        severity: "error",
        file: file.path,
        code: "file.nul",
        message: `${file.path} contains a NUL byte.`,
      });
    }
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");
  return {
    ok: !hasErrors,
    issues,
    files: files.map((file) => ({
      path: file.path,
      kind: file.kind,
      bytes: typeof file.content === "string" ? Buffer.byteLength(file.content) : file.content.byteLength,
    })),
  };
}

export function describePaletteSummary(palette: Palette): string {
  const out = PALETTE_FIELDS.filter((field) => field.contrast).map((field) => {
    return `${field.key} ${palette[field.key]}`;
  });
  return out.join(", ");
}
