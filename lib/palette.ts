import type { Mode } from "./types";

export const PALETTE_KEYS = [
  "mode",
  "accent",
  "selection",
  "muted",
  "background",
  "dark_background",
  "darker_background",
  "lighter_background",
  "foreground",
  "dark_foreground",
  "light_foreground",
  "bright_foreground",
  "red",
  "yellow",
  "orange",
  "green",
  "cyan",
  "blue",
  "magenta",
  "brown",
  "bright_red",
  "bright_yellow",
  "bright_green",
  "bright_cyan",
  "bright_blue",
  "bright_magenta",
] as const;

export type PaletteKey = Exclude<(typeof PALETTE_KEYS)[number], "mode">;

export type Palette = Record<PaletteKey, string> & { mode: Mode; icon_mark?: string };

export const COLOR_KEYS = PALETTE_KEYS.filter((key): key is PaletteKey => key !== "mode");

export interface PaletteField {
  key: PaletteKey;
  label: string;
  group: "surface" | "text" | "accent" | "bright";
  contrast: number;
  hint: string;
}

export const PALETTE_FIELDS: PaletteField[] = [
  { key: "background", label: "Background", group: "surface", contrast: 0, hint: "The base surface: terminals, bar, cards." },
  { key: "dark_background", label: "Dark background", group: "surface", contrast: 0, hint: "One step below background." },
  { key: "darker_background", label: "Darker background", group: "surface", contrast: 0, hint: "Deepest shade, used for wells." },
  { key: "lighter_background", label: "Lighter background", group: "surface", contrast: 0, hint: "One step above background." },
  { key: "selection", label: "Selection", group: "surface", contrast: 0, hint: "Selected text and selected rows." },
  { key: "foreground", label: "Foreground", group: "text", contrast: 7, hint: "Body text. Needs 7:1 on the background." },
  { key: "bright_foreground", label: "Bright foreground", group: "text", contrast: 7, hint: "Cursor and emphasis." },
  { key: "light_foreground", label: "Light foreground", group: "text", contrast: 4.5, hint: "Secondary text." },
  { key: "dark_foreground", label: "Dark foreground", group: "text", contrast: 3, hint: "Dimmed text and comments." },
  { key: "muted", label: "Muted", group: "text", contrast: 3, hint: "Disabled text, separators, hints." },
  { key: "accent", label: "Accent", group: "accent", contrast: 3, hint: "Focus, borders, the widget that wants attention." },
  { key: "red", label: "Red", group: "accent", contrast: 3, hint: "Errors, deletions, urgent." },
  { key: "orange", label: "Orange", group: "accent", contrast: 3, hint: "Warnings, numbers." },
  { key: "yellow", label: "Yellow", group: "accent", contrast: 3, hint: "Strings, classes." },
  { key: "green", label: "Green", group: "accent", contrast: 3, hint: "Success, additions." },
  { key: "cyan", label: "Cyan", group: "accent", contrast: 3, hint: "Types, parameters." },
  { key: "blue", label: "Blue", group: "accent", contrast: 3, hint: "Functions, directories." },
  { key: "magenta", label: "Magenta", group: "accent", contrast: 3, hint: "Keywords, constants." },
  { key: "brown", label: "Brown", group: "accent", contrast: 3, hint: "Special text, tags." },
  { key: "bright_red", label: "Bright red", group: "bright", contrast: 3, hint: "ANSI bright red." },
  { key: "bright_yellow", label: "Bright yellow", group: "bright", contrast: 3, hint: "ANSI bright yellow." },
  { key: "bright_green", label: "Bright green", group: "bright", contrast: 3, hint: "ANSI bright green." },
  { key: "bright_cyan", label: "Bright cyan", group: "bright", contrast: 3, hint: "ANSI bright cyan." },
  { key: "bright_blue", label: "Bright blue", group: "bright", contrast: 3, hint: "ANSI bright blue." },
  { key: "bright_magenta", label: "Bright magenta", group: "bright", contrast: 3, hint: "ANSI bright magenta." },
];

export const FIELD_BY_KEY: Record<PaletteKey, PaletteField> = Object.fromEntries(
  PALETTE_FIELDS.map((field) => [field.key, field]),
) as Record<PaletteKey, PaletteField>;

export interface PaletteSeed {
  mode: Mode;
  background: string;
  foreground: string;
  accent: string;
}

/** Hue anchors for the ANSI set, in OKLCH degrees. */
const ACCENT_HUES: Record<
  "red" | "orange" | "yellow" | "green" | "cyan" | "blue" | "magenta" | "brown",
  number
> = {
  red: 25,
  orange: 60,
  yellow: 95,
  green: 150,
  cyan: 200,
  blue: 255,
  magenta: 320,
  brown: 45,
};

export const DEFAULT_PROJECT_NAME = "my-theme";
