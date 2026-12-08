import {
  adjustOklch,
  hexToOklch,
  isHex,
  mixSrgb,
  oklchToHex,
} from "./color";
import type { Palette } from "./palette";
import type { Mode } from "./types";
import type { Project, StyleSettings, TerminalStyle, ShellStyle, HyprStyle, ZshStyle, StarshipStyle, FileToggleKey, FileToggles } from "./types";
import { paletteFromSeed } from "./palette-ops";

/** Random number generator with optional seed for reproducibility. */
export class SeededRandom {
  private state: number;
  constructor(seed?: number) {
    this.state = seed ?? Math.floor(Math.random() * 0x100000000);
  }
  next(): number {
    // xorshift32
    this.state ^= this.state << 13;
    this.state ^= this.state >>> 17;
    this.state ^= this.state << 5;
    return (this.state >>> 0) / 0x100000000;
  }
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  nextFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }
  choice<T>(arr: T[]): T {
    return arr[this.nextInt(0, arr.length - 1)];
  }
  shuffle<T>(arr: T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

/** Preset color themes that work well together. */
const THEME_PRESETS: Array<{
  label: string;
  mode: Mode;
  background: string;
  foreground: string;
  accentHue: number;
  accentChroma: number;
  accentLightness: { dark: number; light: number };
}> = [
  // Dark themes
  { label: "Midnight Blue", mode: "dark", background: "#0d1117", foreground: "#e6edf3", accentHue: 220, accentChroma: 0.15, accentLightness: { dark: 0.65, light: 0.55 } },
  { label: "Forest Night", mode: "dark", background: "#0f140f", foreground: "#e2ead6", accentHue: 150, accentChroma: 0.14, accentLightness: { dark: 0.7, light: 0.55 } },
  { label: "Deep Purple", mode: "dark", background: "#160f1f", foreground: "#e9dcff", accentHue: 280, accentChroma: 0.16, accentLightness: { dark: 0.68, light: 0.52 } },
  { label: "Crimson Dark", mode: "dark", background: "#1a0d0d", foreground: "#f5d6d6", accentHue: 15, accentChroma: 0.15, accentLightness: { dark: 0.65, light: 0.5 } },
  { label: "Amber Glow", mode: "dark", background: "#1a140a", foreground: "#fef3c7", accentHue: 45, accentChroma: 0.16, accentLightness: { dark: 0.75, light: 0.6 } },
  { label: "Teal Ocean", mode: "dark", background: "#0a1618", foreground: "#d1f0f0", accentHue: 180, accentChroma: 0.14, accentLightness: { dark: 0.68, light: 0.52 } },
  { label: "Rose Quartz", mode: "dark", background: "#1a0f14", foreground: "#fce7f3", accentHue: 340, accentChroma: 0.15, accentLightness: { dark: 0.68, light: 0.55 } },
  { label: "Slate Professional", mode: "dark", background: "#0f172a", foreground: "#f1f5f9", accentHue: 210, accentChroma: 0.12, accentLightness: { dark: 0.62, light: 0.5 } },
  { label: "Warm Sepia", mode: "dark", background: "#1c1410", foreground: "#f5e6d3", accentHue: 35, accentChroma: 0.13, accentLightness: { dark: 0.65, light: 0.52 } },
  { label: "Cyber Neon", mode: "dark", background: "#0a0a0f", foreground: "#f0f0f0", accentHue: 300, accentChroma: 0.2, accentLightness: { dark: 0.7, light: 0.55 } },
  { label: "Nordic Ice", mode: "dark", background: "#1e232c", foreground: "#eceff4", accentHue: 200, accentChroma: 0.12, accentLightness: { dark: 0.6, light: 0.48 } },
  { label: "Dracula", mode: "dark", background: "#282a36", foreground: "#f8f8f2", accentHue: 305, accentChroma: 0.16, accentLightness: { dark: 0.68, light: 0.55 } },
  { label: "Gruvbox", mode: "dark", background: "#1d2021", foreground: "#ebdbb2", accentHue: 45, accentChroma: 0.14, accentLightness: { dark: 0.7, light: 0.55 } },
  { label: "Catppuccin Mocha", mode: "dark", background: "#1e1e2e", foreground: "#cdd6f4", accentHue: 250, accentChroma: 0.14, accentLightness: { dark: 0.65, light: 0.52 } },
  { label: "Tokyo Night", mode: "dark", background: "#1a1b26", foreground: "#a9b1d6", accentHue: 224, accentChroma: 0.14, accentLightness: { dark: 0.65, light: 0.5 } },
  // Light themes
  { label: "Paper Light", mode: "light", background: "#f6f1e6", foreground: "#2b2822", accentHue: 35, accentChroma: 0.12, accentLightness: { dark: 0.55, light: 0.45 } },
  { label: "Mint Fresh", mode: "light", background: "#f0fdf4", foreground: "#14532d", accentHue: 150, accentChroma: 0.14, accentLightness: { dark: 0.55, light: 0.42 } },
  { label: "Lavender Dream", mode: "light", background: "#faf5ff", foreground: "#4c1d95", accentHue: 270, accentChroma: 0.15, accentLightness: { dark: 0.52, light: 0.4 } },
  { label: "Sky Blue", mode: "light", background: "#f0f9ff", foreground: "#0c4a6e", accentHue: 200, accentChroma: 0.14, accentLightness: { dark: 0.55, light: 0.42 } },
  { label: "Rose Light", mode: "light", background: "#fff1f2", foreground: "#9f1239", accentHue: 345, accentChroma: 0.16, accentLightness: { dark: 0.55, light: 0.4 } },
  { label: "Warm Sand", mode: "light", background: "#fdf8f3", foreground: "#43302e", accentHue: 25, accentChroma: 0.12, accentLightness: { dark: 0.52, light: 0.4 } },
  { label: "Solarized Light", mode: "light", background: "#fdf6e3", foreground: "#657b83", accentHue: 200, accentChroma: 0.11, accentLightness: { dark: 0.5, light: 0.45 } },
];

/** Terminal font families commonly available. */
const MONO_FONTS = [
  "JetBrainsMono Nerd Font",
  "JetBrains Mono",
  "FiraCode Nerd Font",
  "Fira Code",
  "Cascadia Code",
  "Cascadia Mono",
  "Monaspace Neon",
  "Monaspace Argon",
  "Monaspace Xenon",
  "Monaspace Radon",
  "Monaspace Krypton",
  "Iosevka",
  "Iosevka Nerd Font",
  "Victor Mono",
  "Hack Nerd Font",
  "Hack",
  "Source Code Pro",
  "Ubuntu Mono",
  "DejaVu Sans Mono",
];

/** Generate a random but cohesive palette from a preset. */
export function randomPalette(rng: SeededRandom): Palette {
  const preset = rng.choice(THEME_PRESETS);
  const dark = preset.mode === "dark";
  
  // Add some variation to the preset
  const bgShift = rng.nextFloat(-0.02, 0.02);
  const fgShift = rng.nextFloat(-0.02, 0.02);
  const accentHueShift = rng.nextInt(-10, 10);
  const accentChromaShift = rng.nextFloat(-0.02, 0.02);
  const accentLightShift = rng.nextFloat(-0.03, 0.03);

  const bgL = hexToOklch(preset.background).l + bgShift;
  const fgL = hexToOklch(preset.foreground).l + fgShift;
  const accentH = (preset.accentHue + accentHueShift + 360) % 360;
  const accentC = Math.max(0.08, Math.min(0.2, preset.accentChroma + accentChromaShift));
  const accentL = dark 
    ? Math.max(0.4, Math.min(0.85, preset.accentLightness.dark + accentLightShift))
    : Math.max(0.35, Math.min(0.65, preset.accentLightness.light + accentLightShift));

  const background = oklchToHex({ l: clamp(bgL, dark ? 0.05 : 0.85, dark ? 0.25 : 0.98), c: 0.01, h: preset.accentHue });
  const foreground = oklchToHex({ l: clamp(fgL, dark ? 0.75 : 0.15, dark ? 0.98 : 0.4), c: 0.01, h: preset.accentHue + 180 });
  const accent = oklchToHex({ l: accentL, c: accentC, h: accentH });

  return paletteFromSeed({ mode: preset.mode, background, foreground, accent });
}

/** Generate random terminal style. */
export function randomTerminalStyle(rng: SeededRandom, palette: Palette): TerminalStyle {
  const dark = palette.mode === "dark";
  return {
    fontFamily: rng.choice([...MONO_FONTS, ""]), // Include empty for system default
    fontSize: rng.choice([8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13, 14]),
    opacity: dark ? rng.nextFloat(0.85, 1) : rng.nextFloat(0.9, 1),
  };
}

/** Generate random shell style. */
export function randomShellStyle(rng: SeededRandom): ShellStyle {
  return {
    barHeight: rng.choice([24, 26, 28, 30, 32, 34, 36]),
    fontBaseSize: rng.choice([10, 11, 12, 13, 14]),
    spacingScale: rng.nextFloat(0.85, 1.25),
    borderWidth: rng.choice([0, 1, 2]),
  };
}

/** Generate random Hyprland style. */
export function randomHyprStyle(rng: SeededRandom, palette: Palette): HyprStyle {
  const dark = palette.mode === "dark";
  const blur = rng.next() < 0.4;
  const shadow = rng.next() < 0.5;
  const dimInactive = rng.next() < 0.3;
  const rounding = rng.choice([0, 4, 6, 8, 10, 12, 14]);
  
  return {
    borderSize: rng.choice([0, 1, 2, 3, 4]),
    activeGradientAngle: rng.choice([-135, -90, -45, 0, 45, 90, 135, 180]),
    inactiveGradientAngle: rng.choice([-135, -90, -45, 0, 45, 90, 135, 180]),
    gapsIn: rng.choice([0, 2, 4, 5, 6, 8, 10, 12]),
    gapsOut: rng.choice([0, 4, 6, 8, 10, 12, 15, 18, 20]),
    rounding,
    blur,
    blurSize: blur ? rng.choice([4, 5, 6, 7, 8, 10, 12]) : 6,
    blurPasses: blur ? rng.choice([1, 2, 3, 4]) : 2,
    shadow,
    shadowRange: shadow ? rng.choice([8, 10, 12, 15, 18, 20, 25]) : 12,
    dimInactive,
    dimStrength: dimInactive ? rng.nextFloat(0.05, 0.3) : 0.15,
    activeOpacity: rng.nextFloat(0.85, 1),
    inactiveOpacity: rng.nextFloat(0.75, 1),
  };
}

/** Generate random Zsh style. */
export function randomZshStyle(rng: SeededRandom): ZshStyle {
  return {
    ohMyZsh: rng.next() < 0.9,
    autosuggestions: rng.next() < 0.85,
    syntaxHighlighting: rng.next() < 0.85,
    completions: rng.next() < 0.8,
    fzf: rng.next() < 0.7,
    zoxide: rng.next() < 0.6,
    customAliases: "",
    histfile: "",
    histsize: rng.choice([10000, 20000, 50000, 100000]),
    savehist: rng.choice([10000, 20000, 50000, 100000]),
  };
}

/** Generate random Starship style. */
export function randomStarshipStyle(rng: SeededRandom, palette: Palette): StarshipStyle {
  const accent = palette.accent;
  const muted = palette.muted;
  const foreground = palette.foreground;
  
  // Choose a format style
  const formatStyle = rng.choice([
    "[$directory$git_branch$git_status]($style)$character",           // Default
    "$character$directory$git_branch$git_status",                     // Compact
    "[$all]$character",                                               // Minimal
    "$directory\n$git_branch$git_status\n$character",                 // Multi-line
    "[$directory]($style) [$git_branch]($style) [$git_status]($style)\n$character", // Structured
  ]);

  // Character symbols
  const successSymbols = ["[❯](bold cyan)", "[▶](bold green)", "[➜](bold blue)", "[→](bold magenta)", "[❯❯](bold cyan)"];
  const errorSymbols = ["[✗](bold red)", "[✕](bold red)", "[✘](bold red)", "[✗✗](bold red)"];
  const vicmdSymbols = ["[❮](bold cyan)", "[◀](bold yellow)", "[←](bold blue)", "[❮❮](bold cyan)"];

  // Git status symbols
  const aheadSymbols = ["⇡${count} ", "↑${count} ", "▲${count} ", "+${count} "];
  const behindSymbols = ["⇣${count} ", "↓${count} ", "▼${count} ", "-${count} "];
  const divergedSymbols = ["⇕⇡${ahead_count}⇣${behind_count} ", "↕↑${ahead_count}↓${behind_count} ", "⇅${ahead_count}/${behind_count} "];
  const conflictedSymbols = [" ", "⚡ ", "✖ ", "✗ "];
  const upToDateSymbols = [" ", "✓ ", "✔ ", "✅ "];
  const untrackedSymbols = ["? ", "★ ", "✦ ", "● "];
  const modifiedSymbols = [" ", "● ", "✎ ", "~ "];
  const stagedSymbols = ["+ ", "● ", "✚ ", "S "];

  return {
    format: formatStyle,
    addNewline: rng.next() < 0.6,
    commandTimeout: rng.choice([100, 200, 300, 500, 1000]),
    character: {
      successSymbol: rng.choice(successSymbols),
      errorSymbol: rng.choice(errorSymbols),
      vicmdSymbol: rng.choice(vicmdSymbols),
    },
    directory: {
      truncationLength: rng.choice([1, 2, 3, 4]),
      truncationSymbol: rng.choice(["…/", "…/", "…/", "/…/", "⋯/"]),
      repoRootStyle: rng.choice(["bold cyan", "bold blue", "bold magenta", "bold green", "bold yellow"]),
      repoRootFormat: rng.choice([
        "[$repo_root]($repo_root_style)[$path]($style)[$read_only]($read_only_style) ",
        "[$repo_root]($repo_root_style)/$path ",
        "[$repo_root]($repo_root_style) ",
      ]),
    },
    gitBranch: {
      format: rng.choice(["[$branch]($style) ", "($branch) ", "⌥ $branch ", "🌿 $branch "]),
      style: rng.choice(["italic cyan", "bold blue", "italic magenta", "bold green", "italic yellow"]),
    },
    gitStatus: {
      format: rng.choice(["[$all_status]($style)", "($style)$all_status", "[$all_status]($style) "]),
      style: rng.choice(["cyan", "yellow", "magenta", "green", "blue"]),
      ahead: rng.choice(aheadSymbols),
      diverged: rng.choice(divergedSymbols),
      behind: rng.choice(behindSymbols),
      conflicted: rng.choice(conflictedSymbols),
      upToDate: rng.choice(upToDateSymbols),
      untracked: rng.choice(untrackedSymbols),
      modified: rng.choice(modifiedSymbols),
      staged: rng.choice(stagedSymbols),
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Generate a complete random theme configuration. */
export interface RandomThemeOptions {
  /** Seed for reproducibility. If not provided, uses current time. */
  seed?: number;
  /** Whether to randomize the palette. */
  palette?: boolean;
  /** Whether to randomize terminal style. */
  terminal?: boolean;
  /** Whether to randomize shell style. */
  shell?: boolean;
  /** Whether to randomize Hyprland style. */
  hyprland?: boolean;
  /** Whether to randomize Zsh style. */
  zsh?: boolean;
  /** Whether to randomize Starship style. */
  starship?: boolean;
  /** Whether to randomize file toggles. */
  files?: boolean;
  /** Whether to randomize VS Code extension. */
  vscode?: boolean;
  /** Whether to randomize Neovim setting. */
  neovim?: boolean;
}

export function randomizeTheme(project: Project, options: RandomThemeOptions = {}): Project {
  const {
    seed,
    palette = true,
    terminal = true,
    shell = true,
    hyprland = true,
    zsh = true,
    starship = true,
    files = false,
    vscode = false,
    neovim = false,
  } = options;

  const rng = new SeededRandom(seed);
  const next = structuredClone(project);

  // Generate a new name based on the palette
  if (palette) {
    const newPalette = randomPalette(rng);
    next.palette = newPalette;
    // Update name to reflect the new theme
    const preset = rng.choice(THEME_PRESETS);
    next.name = preset.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    next.displayName = preset.label;
  }

  if (terminal) {
    next.style.terminal = randomTerminalStyle(rng, next.palette);
  }

  if (shell) {
    next.style.shell = randomShellStyle(rng);
  }

  if (hyprland) {
    next.style.hyprland = randomHyprStyle(rng, next.palette);
  }

  if (zsh) {
    next.style.zsh = randomZshStyle(rng);
  }

  if (starship) {
    next.style.starship = randomStarshipStyle(rng, next.palette);
  }

  if (vscode) {
    // Could add random VS Code extension selection here
  }

  if (neovim) {
    next.style.neovim = rng.next() < 0.8;
  }

  if (files) {
    // Randomly enable/disable file toggles (but keep colors.toml and preview)
    const toggleKeys = Object.keys(next.files) as FileToggleKey[];
    for (const key of toggleKeys) {
      if (key === "preview") continue;
      next.files[key] = rng.next() < 0.3; // 30% chance to enable
    }
    // Always keep at least some terminal configs
    next.files.alacritty = rng.next() < 0.5;
    next.files.kitty = rng.next() < 0.5;
    next.files.ghostty = rng.next() < 0.3;
  }

  return next;
}

/** Generate multiple random theme variations for a "shuffle" feature. */
export function generateRandomVariations(count: number, baseProject?: Project): Project[] {
  const variations: Project[] = [];
  const base = baseProject ?? createBaseProject();
  
  for (let i = 0; i < count; i++) {
    const seed = baseProject ? undefined : Date.now() + i;
    variations.push(randomizeTheme(base, { seed, files: false }));
  }
  
  return variations;
}

function createBaseProject(): Project {
  // This would normally import from project.ts, but we avoid circular deps
  return {
    schemaVersion: 1,
    name: "random-theme",
    displayName: "Random Theme",
    description: "",
    palette: paletteFromSeed({ mode: "dark", background: "#16181d", foreground: "#e8e4da", accent: "#7aa2f7" }),
    style: {
      terminal: { fontFamily: "", fontSize: 9, opacity: 1 },
      shell: { barHeight: 26, fontBaseSize: 12, spacingScale: 1, borderWidth: 1 },
      hyprland: {
        borderSize: 2, activeGradientAngle: 45, inactiveGradientAngle: 45,
        gapsIn: 5, gapsOut: 10, rounding: 0, blur: false, blurSize: 6, blurPasses: 2,
        shadow: false, shadowRange: 12, dimInactive: false, dimStrength: 0.15,
        activeOpacity: 1, inactiveOpacity: 1,
      },
      vscodeExtension: "",
      neovim: true,
      zsh: {
        ohMyZsh: true, autosuggestions: true, syntaxHighlighting: true,
        completions: true, fzf: true, zoxide: true, customAliases: "",
        histfile: "", histsize: 50000, savehist: 50000,
      },
      starship: {
        format: "[$directory$git_branch$git_status]($style)$character",
        addNewline: true, commandTimeout: 200,
        character: { successSymbol: "[❯](bold cyan)", errorSymbol: "[✗](bold cyan)", vicmdSymbol: "[❮](bold cyan)" },
        directory: { truncationLength: 2, truncationSymbol: "…/", repoRootStyle: "bold cyan", repoRootFormat: "[$repo_root]($repo_root_style)[$path]($style)[$read_only]($read_only_style) " },
        gitBranch: { format: "[$branch]($style) ", style: "italic cyan" },
        gitStatus: { format: "[$all_status]($style)", style: "cyan", ahead: "⇡${count} ", diverged: "⇕⇡${ahead_count}⇣${behind_count} ", behind: "⇣${count} ", conflicted: " ", upToDate: " ", untracked: "? ", modified: " ", staged: "" },
      },
    },
    files: {
      preview: true, shell: false, lock: false, hyprland: false,
      alacritty: false, kitty: false, ghostty: false, foot: false,
      btop: false, chromium: false, vscode: false, neovim: false,
      keyboard: false, lightModeMarker: false, zsh: false, starship: false,
    },
  };
}