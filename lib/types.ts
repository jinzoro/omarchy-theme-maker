import type { Palette } from "./palette";

export type Mode = "dark" | "light";

export interface TerminalStyle {
  /** Empty means "Omarchy's current monospace font". */
  fontFamily: string;
  fontSize: number;
  /** 0.6 .. 1, written into the terminal overrides and Ghostty's config. */
  opacity: number;
}

export interface ShellStyle {
  /** Cross-axis size of the bar in px, at font base-size 12. */
  barHeight: number;
  /** The shell's rem root. */
  fontBaseSize: number;
  spacingScale: number;
  borderWidth: number;
}

export interface ZshStyle {
  /** Enable Oh My Zsh (adds git, sudo, history, web-search plugins). */
  ohMyZsh: boolean;
  /** Enable zsh-autosuggestions plugin. */
  autosuggestions: boolean;
  /** Enable zsh-syntax-highlighting plugin. */
  syntaxHighlighting: boolean;
  /** Enable zsh-completions. */
  completions: boolean;
  /** Enable fzf key bindings and completion. */
  fzf: boolean;
  /** Enable zoxide (smarter cd). */
  zoxide: boolean;
  /** Custom aliases to include. */
  customAliases: string;
  /** History file path (empty = default). */
  histfile: string;
  /** History size. */
  histsize: number;
  /** Save history size. */
  savehist: number;
}

export interface StarshipStyle {
  /** Starship prompt format string. */
  format: string;
  /** Add a blank line before the prompt. */
  addNewline: boolean;
  /** Command timeout in ms. */
  commandTimeout: number;
  /** Character module settings. */
  character: {
    successSymbol: string;
    errorSymbol: string;
    vicmdSymbol: string;
  };
  /** Directory module settings. */
  directory: {
    truncationLength: number;
    truncationSymbol: string;
    repoRootStyle: string;
    repoRootFormat: string;
  };
  /** Git branch module settings. */
  gitBranch: {
    format: string;
    style: string;
  };
  /** Git status module settings. */
  gitStatus: {
    format: string;
    style: string;
    ahead: string;
    diverged: string;
    behind: string;
    conflicted: string;
    upToDate: string;
    untracked: string;
    modified: string;
    staged: string;
  };
}

export interface HyprStyle {
  borderSize: number;
  activeGradientAngle: number;
  inactiveGradientAngle: number;
  gapsIn: number;
  gapsOut: number;
  rounding: number;
  blur: boolean;
  blurSize: number;
  blurPasses: number;
  shadow: boolean;
  shadowRange: number;
  dimInactive: boolean;
  dimStrength: number;
  activeOpacity: number;
  inactiveOpacity: number;
}

export interface StyleSettings {
  terminal: TerminalStyle;
  shell: ShellStyle;
  hyprland: HyprStyle;
  /** Optional published extension that supplies the VS Code theme, e.g. "arcticicestudio.nord-visual-studio-code". */
  vscodeExtension: string;
  /** Generate a standalone Neovim palette spec (aether.nvim) or leave Neovim alone. */
  neovim: boolean;
  /** Zsh configuration settings. */
  zsh: ZshStyle;
  /** Starship prompt configuration settings. */
  starship: StarshipStyle;
}

export type FileToggleKey =
  | "preview"
  | "shell"
  | "lock"
  | "hyprland"
  | "alacritty"
  | "kitty"
  | "ghostty"
  | "foot"
  | "btop"
  | "chromium"
  | "vscode"
  | "neovim"
  | "keyboard"
  | "lightModeMarker"
  | "zsh"
  | "starship";

export type FileToggles = Record<FileToggleKey, boolean>;

export interface FileToggleInfo {
  key: FileToggleKey;
  path: string;
  label: string;
  description: string;
  /** Safe to enable by default when the file is generated from the palette. */
  recommended: boolean;
}

export const FILE_TOGGLES: FileToggleInfo[] = [
  {
    key: "preview",
    path: "preview.png",
    label: "preview.png",
    description: "A rendered desktop mock of the theme, shown in Omarchy's theme picker.",
    recommended: true,
  },
  {
    key: "shell",
    path: "shell.toml",
    label: "Shell (shell.toml)",
    description:
      "Replaces the generated shell.toml: bar size, type scale, spacing and the border tokens every panel uses.",
    recommended: false,
  },
  {
    key: "lock",
    path: "shell.lock.toml",
    label: "Lock screen (shell.lock.toml)",
    description: "Overrides the [lock] section: password field, border and error colors.",
    recommended: false,
  },
  {
    key: "hyprland",
    path: "hyprland.lua",
    label: "Hyprland (hyprland.lua)",
    description:
      "Border gradient, gaps, rounding, blur, shadow, dimming and window opacity, loaded after Omarchy's defaults.",
    recommended: false,
  },
  {
    key: "alacritty",
    path: "alacritty.toml",
    label: "Alacritty (alacritty.toml)",
    description: "Full Alacritty color scheme plus the terminal font.",
    recommended: false,
  },
  {
    key: "kitty",
    path: "kitty.conf",
    label: "Kitty (kitty.conf)",
    description: "Full Kitty palette, cursor and font.",
    recommended: false,
  },
  {
    key: "ghostty",
    path: "ghostty.conf",
    label: "Ghostty (ghostty.conf)",
    description: "Full Ghostty palette, cursor and font.",
    recommended: false,
  },
  {
    key: "foot",
    path: "foot.ini",
    label: "foot (foot.ini)",
    description: "Full foot palette, cursor and font.",
    recommended: false,
  },
  {
    key: "btop",
    path: "btop.theme",
    label: "btop (btop.theme)",
    description: "The full btop theme file.",
    recommended: false,
  },
  {
    key: "chromium",
    path: "chromium.theme",
    label: "Chromium (chromium.theme)",
    description: "The browser chrome color, as an RGB triplet.",
    recommended: false,
  },
  {
    key: "vscode",
    path: "vscode.json",
    label: "VS Code (vscode.json)",
    description:
      "Names the extension that supplies the VS Code theme. Leave it off to use Omarchy's generated palette.",
    recommended: false,
  },
  {
    key: "neovim",
    path: "neovim.lua",
    label: "Neovim (neovim.lua)",
    description: "A lazy.nvim colorscheme spec for aether.nvim built from this palette.",
    recommended: false,
  },
  {
    key: "keyboard",
    path: "keyboard.rgb",
    label: "Keyboard backlight (keyboard.rgb)",
    description: "The accent color as a bare hex triplet for RGB keyboards.",
    recommended: false,
  },
  {
    key: "lightModeMarker",
    path: "light.mode",
    label: "Legacy light marker (light.mode)",
    description:
      "Only needed by older Omarchy releases. Current releases read mode from colors.toml.",
    recommended: false,
  },
  {
    key: "zsh",
    path: "zsh.toml",
    label: "Zsh (zsh.toml)",
    description:
      "Oh My Zsh, plugins (autosuggestions, syntax highlighting, completions, fzf, zoxide), aliases, and history settings.",
    recommended: false,
  },
  {
    key: "starship",
    path: "starship.toml",
    label: "Starship (starship.toml)",
    description:
      "Prompt format, character, directory, git branch, and git status styling using theme colors.",
    recommended: false,
  },
];

export interface Project {
  schemaVersion: 1;
  /** Folder slug and command-line name, e.g. "my-theme". */
  name: string;
  /** Shown name, e.g. "My Theme". */
  displayName: string;
  description: string;
  palette: Palette;
  style: StyleSettings;
  files: FileToggles;
}

export interface GeneratedFile {
  path: string;
  content: string | Uint8Array;
  kind: "toml" | "json" | "lua" | "ini" | "conf" | "css" | "text" | "png" | "svg";
}

export type Severity = "error" | "warning";

export interface Issue {
  severity: Severity;
  message: string;
  file?: string;
  key?: string;
  code?: string;
}

export interface ThemeSummary {
  name: string;
  displayName: string;
  source: "user" | "stock";
  mode: Mode | "unknown";
  background: string;
  foreground: string;
  accent: string;
  swatches: string[];
  problem: string | null;
  hasColorsToml: boolean;
  files: string[];
  /** True when the folder came from a git clone, so Omarchy drops code-bearing files. */
  cloned: boolean;
}

export interface FontList {
  ui: string[];
  mono: string[];
}

export interface OmarchyInfo {
  version: string;
  omarchyPath: string;
  userThemePath: string;
  stockThemePath: string;
  currentTheme: string;
  currentThemePath: string;
  themes: ThemeSummary[];
  templates: string[];
  webThemeSurfaces: {
    note: string;
    legacy: string[];
  };
  fonts: FontList;
  capabilities: {
    rsvg: boolean;
    magick: boolean;
    luac: boolean;
    omarchyThemeSet: boolean;
  };
}

export interface ValidationReport {
  ok: boolean;
  issues: Issue[];
  files: { path: string; kind: string; bytes: number }[];
}
