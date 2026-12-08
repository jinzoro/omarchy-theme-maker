import {
  adjustOklch,
  clamp,
  contrastRatio,
  ensureContrast,
  hexToOklch,
  isHex,
  luminance,
  mixSrgb,
  oklchToHex,
} from "./color";
import {
  COLOR_KEYS,
  DEFAULT_PROJECT_NAME,
  PALETTE_FIELDS,
  type Palette,
  type PaletteKey,
  type PaletteSeed,
} from "./palette";
import type { Issue, Mode } from "./types";

const ACCENT_SPEC: Record<
  "red" | "orange" | "yellow" | "green" | "cyan" | "blue" | "magenta" | "brown",
  { h: number; lDark: number; lLight: number; cScale: number }
> = {
  red: { h: 25, lDark: 0.7, lLight: 0.52, cScale: 0.95 },
  orange: { h: 58, lDark: 0.78, lLight: 0.58, cScale: 0.9 },
  yellow: { h: 95, lDark: 0.86, lLight: 0.62, cScale: 0.9 },
  green: { h: 150, lDark: 0.78, lLight: 0.53, cScale: 1 },
  cyan: { h: 200, lDark: 0.8, lLight: 0.55, cScale: 0.9 },
  blue: { h: 255, lDark: 0.72, lLight: 0.5, cScale: 0.95 },
  magenta: { h: 320, lDark: 0.76, lLight: 0.54, cScale: 0.95 },
  brown: { h: 45, lDark: 0.52, lLight: 0.42, cScale: 0.42 },
};

export const SEED_PRESETS: (PaletteSeed & { label: string })[] = [
  { label: "Carbon", mode: "dark", background: "#16181d", foreground: "#e8e4da", accent: "#7aa2f7" },
  { label: "Tea House", mode: "dark", background: "#1c1714", foreground: "#efe3d0", accent: "#d98f5f" },
  { label: "Deep Sea", mode: "dark", background: "#0d1b22", foreground: "#d7ecef", accent: "#4fc3c9" },
  { label: "Cyber", mode: "dark", background: "#120b1c", foreground: "#e9dcff", accent: "#b14cff" },
  { label: "Forest", mode: "dark", background: "#12180f", foreground: "#e2ead6", accent: "#8fbc6a" },
  { label: "Paper", mode: "light", background: "#f6f1e6", foreground: "#2b2822", accent: "#9a5b33" },
  { label: "Blueprint", mode: "light", background: "#eef2f7", foreground: "#1d2733", accent: "#2b6cb0" },
  { label: "Rosewater", mode: "light", background: "#fbf0f0", foreground: "#33262a", accent: "#b04a62" },
];

export function seedFromPreset(preset: PaletteSeed): PaletteSeed {
  return { mode: preset.mode, background: preset.background, foreground: preset.foreground, accent: preset.accent };
}

export function paletteFromSeed(seed: PaletteSeed): Palette {
  const mode = seed.mode;
  const dark = mode === "dark";
  const background = normalizeOr(seed.background, dark ? "#16181d" : "#f6f1e6");
  const foreground = normalizeOr(seed.foreground, dark ? "#e8e4da" : "#2b2822");
  const accent = normalizeOr(seed.accent, "#7aa2f7");

  const bgL = hexToOklch(background).l;
  const fgL = hexToOklch(foreground).l;
  const accentC = hexToOklch(accent).c;
  const chroma = clamp(accentC * 0.9, 0.1, 0.17);

  const darkBackground = adjustOklch(background, {
    lSet: clamp(bgL + (dark ? -0.032 : -0.028), 0, 1),
    c: 0.004,
  });
  const darkerBackground = adjustOklch(background, {
    lSet: clamp(bgL + (dark ? -0.065 : -0.058), 0, 1),
    c: 0.006,
  });
  const lighterBackground = adjustOklch(background, {
    lSet: clamp(bgL + (dark ? 0.05 : 0.028), 0, 1),
    c: 0.004,
  });

  const selection = mixSrgb(background, foreground, 0.16);
  const muted = ensureContrast(mixSrgb(background, foreground, 0.46), background, 3);
  const darkForeground = ensureContrast(mixSrgb(background, foreground, 0.58), background, 3);
  const lightForeground = ensureContrast(mixSrgb(background, foreground, 0.82), background, 4.5);
  const brightForeground = ensureContrast(mixSrgb(foreground, dark ? "#ffffff" : "#000000", 0.08), background, 7);
  const readableForeground = ensureContrast(foreground, background, 7);

  const accents: Partial<Record<PaletteKey, string>> = {};
  for (const [name, spec] of Object.entries(ACCENT_SPEC) as [
    keyof typeof ACCENT_SPEC,
    (typeof ACCENT_SPEC)[keyof typeof ACCENT_SPEC],
  ][]) {
    const base = oklchToHex({
      l: dark ? spec.lDark : spec.lLight,
      c: chroma * spec.cScale,
      h: spec.h,
    });
    const readable = ensureContrast(base, background, name === "brown" ? 3 : 3.5);
    accents[name] = readable;
    if (name === "brown") continue;
    const bright = adjustOklch(readable, { l: dark ? 0.055 : -0.055, c: 0.008 });
    accents[`bright_${name}` as PaletteKey] = ensureContrast(bright, background, 3);
  }

  const palette: Palette = {
    mode,
    accent: ensureContrast(accent, background, 3),
    selection,
    muted,
    background,
    dark_background: darkBackground,
    darker_background: darkerBackground,
    lighter_background: lighterBackground,
    foreground: readableForeground,
    dark_foreground: darkForeground,
    light_foreground: lightForeground,
    bright_foreground: brightForeground,
    red: accents.red!,
    yellow: accents.yellow!,
    orange: accents.orange!,
    green: accents.green!,
    cyan: accents.cyan!,
    blue: accents.blue!,
    magenta: accents.magenta!,
    brown: accents.brown!,
    bright_red: accents.bright_red!,
    bright_yellow: accents.bright_yellow!,
    bright_green: accents.bright_green!,
    bright_cyan: accents.bright_cyan!,
    bright_blue: accents.bright_blue!,
    bright_magenta: accents.bright_magenta!,
    icon_mark: ensureContrast(accent, background, 3),
  };

  // A light theme's light_foreground is its secondary text; keep it readable.
  if (!dark && fgL < 0.4) {
    palette.foreground = ensureContrast(palette.foreground, background, 7);
  }

  return palette;
}

/** The same theme's light twin, or dark twin, keeping its hues. */
export function counterpartPalette(palette: Palette): Palette {
  const target: Mode = palette.mode === "dark" ? "light" : "dark";
  const dark = target === "dark";
  const bg = hexToOklch(palette.background);
  const fg = hexToOklch(palette.foreground);
  const accent = hexToOklch(palette.accent);
  return paletteFromSeed({
    mode: target,
    background: oklchToHex({
      l: dark ? 0.17 : 0.965,
      c: Math.min(bg.c, dark ? 0.03 : 0.015),
      h: bg.h,
    }),
    foreground: oklchToHex({
      l: dark ? 0.93 : 0.24,
      c: Math.min(fg.c, 0.02),
      h: fg.h,
    }),
    accent: oklchToHex({
      l: dark ? 0.74 : 0.5,
      c: accent.c,
      h: accent.h,
    }),
  });
}

function normalizeOr(value: string, fallback: string): string {
  return isHex(value) ? value.toLowerCase() : fallback;
}

/** Coerce anything read from disk or a draft into a complete palette. */
export function normalizePalette(input: Partial<Record<string, unknown>>): Palette {
  const mode: Mode = input.mode === "light" ? "light" : "dark";
  const background = typeof input.background === "string" && isHex(input.background) ? input.background : "#16181d";
  const foreground = typeof input.foreground === "string" && isHex(input.foreground) ? input.foreground : "#e8e4da";
  const accent = typeof input.accent === "string" && isHex(input.accent) ? input.accent : "#7aa2f7";
  const derived = paletteFromSeed({ mode, background, foreground, accent });
  for (const key of COLOR_KEYS) {
    const value = input[key];
    if (typeof value === "string" && isHex(value)) {
      derived[key] = value.toLowerCase();
    }
  }
  if (typeof input.icon_mark === "string" && isHex(input.icon_mark)) {
    derived.icon_mark = input.icon_mark.toLowerCase();
  }
  return derived;
}

export function validatePalette(palette: Palette): Issue[] {
  const issues: Issue[] = [];
  for (const field of PALETTE_FIELDS) {
    const value = palette[field.key];
    if (!value) {
      issues.push({
        severity: "error",
        file: "colors.toml",
        key: field.key,
        code: "palette.missing",
        message: `colors.toml has no ${field.label.toLowerCase()}.`,
      });
    } else if (!isHex(value)) {
      issues.push({
        severity: "error",
        file: "colors.toml",
        key: field.key,
        code: "palette.bad-hex",
        message: `${field.label} is ${value}, not a #rrggbb color.`,
      });
    }
  }
  if (palette.mode !== "dark" && palette.mode !== "light") {
    issues.push({
      severity: "error",
      file: "colors.toml",
      key: "mode",
      code: "palette.mode",
      message: 'mode must be "dark" or "light".',
    });
  }

  if (isHex(palette.background)) {
    for (const field of PALETTE_FIELDS) {
      if (!field.contrast || !isHex(palette[field.key])) continue;
      const ratio = contrastRatio(palette[field.key], palette.background);
      if (ratio < field.contrast) {
        issues.push({
          severity: "warning",
          file: "colors.toml",
          key: field.key,
          code: "contrast.low",
          message: `${field.label} on Background is ${ratio.toFixed(1)}:1, under the ${field.contrast}:1 that keeps it readable.`,
        });
      }
    }
    if (isHex(palette.selection)) {
      const ratio = contrastRatio(palette.foreground, palette.selection);
      if (ratio < 4.5) {
        issues.push({
          severity: "warning",
          file: "colors.toml",
          key: "selection",
          code: "contrast.selection",
          message: `Foreground on Selection is ${ratio.toFixed(1)}:1, under 4.5:1.`,
        });
      }
    }
    const bgLum = luminance(palette.background);
    if (palette.mode === "dark" && bgLum > 0.28) {
      issues.push({
        severity: "warning",
        file: "colors.toml",
        key: "mode",
        code: "mode.mismatch",
        message: "mode is dark but the background is light; Omarchy will look wrong in dark-mode apps.",
      });
    }
    if (palette.mode === "light" && bgLum < 0.45) {
      issues.push({
        severity: "warning",
        file: "colors.toml",
        key: "mode",
        code: "mode.mismatch",
        message: "mode is light but the background is dark; Omarchy will look wrong in light-mode apps.",
      });
    }
  }

  return issues;
}

export function defaultProjectName(): string {
  return DEFAULT_PROJECT_NAME;
}

export { PALETTE_FIELDS };
