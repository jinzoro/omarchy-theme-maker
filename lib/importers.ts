import { contrastRatio, hexToOklch, isHex, lighten, luminance, normalizeHex } from "./color";
import type { Palette, PaletteSeed } from "./palette";
import { paletteFromSeed } from "./palette-ops";
import type { Mode } from "./types";

export class ImportError extends Error {}

const BASE16_KEYS = [
  "base00",
  "base01",
  "base02",
  "base03",
  "base04",
  "base05",
  "base06",
  "base07",
  "base08",
  "base09",
  "base0A",
  "base0B",
  "base0C",
  "base0D",
  "base0E",
  "base0F",
] as const;

export interface Base16Scheme {
  name: string;
  base: Record<string, string>;
}

/**
 * Read a base16 scheme from JSON (`{"base00": "1e1e2e"}`), a YAML scheme
 * (`base00: "1e1e2e"`) or a bare list of sixteen colors.
 */
export function parseBase16(text: string): Base16Scheme {
  const trimmed = text.trim();
  if (!trimmed) throw new ImportError("The file is empty.");

  const found: Record<string, string> = {};
  let name = "Imported Base16";

  if (trimmed.startsWith("{")) {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new ImportError("That looks like JSON but it does not parse.");
    }
    if (!data || typeof data !== "object") throw new ImportError("The JSON is not a base16 scheme.");
    const record = data as Record<string, unknown>;
    if (typeof record.name === "string") name = record.name;
    if (record.palette && typeof record.palette === "object") {
      Object.assign(found, record.palette as Record<string, unknown>);
    } else {
      Object.assign(found, record);
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    const bare: string[] = [];
    for (const line of lines) {
      const nameMatch = /^\s*(?:name|scheme)\s*:\s*["']?([^"'\n]+)["']?\s*$/.exec(line);
      if (nameMatch) name = nameMatch[1].trim();
      const pair = /^\s*(base0[0-9a-fA-F])\s*:\s*["']?#?([0-9a-fA-F]{6})["']?\s*(?:#.*)?$/.exec(line);
      if (pair) {
        found[pair[1].toLowerCase()] = `#${pair[2].toLowerCase()}`;
        continue;
      }
      const colorOnly = /^\s*["']?#?([0-9a-fA-F]{6})["']?\s*(?:#.*)?$/.exec(line);
      if (colorOnly) bare.push(`#${colorOnly[1].toLowerCase()}`);
    }
    if (bare.length >= 16 && Object.keys(found).length === 0) {
      BASE16_KEYS.forEach((key, index) => {
        found[key.toLowerCase()] = bare[index];
      });
    }
  }

  const base: Record<string, string> = {};
  for (const key of BASE16_KEYS) {
    const raw = found[key] ?? found[key.toLowerCase()];
    if (typeof raw !== "string") continue;
    const hex = normalizeHex(raw);
    if (hex) base[key.toLowerCase()] = hex;
  }
  if (!base.base00 || !base.base05) {
    throw new ImportError("A base16 scheme needs at least base00 (background) and base05 (foreground).");
  }
  return { name, base };
}

export function paletteFromBase16(scheme: Base16Scheme): Palette {
  const b = (key: string, fallback: string) => scheme.base[key] ?? fallback;
  const background = b("base00", "#16181d");
  const mode: Mode = luminance(background) > 0.4 ? "light" : "dark";
  const seed: PaletteSeed = {
    mode,
    background,
    foreground: b("base05", mode === "dark" ? "#e8e4da" : "#2b2822"),
    accent: b("base0d", "#7aa2f7"),
  };
  const palette = paletteFromSeed(seed);
  palette.background = background;
  palette.dark_background = b("base01", palette.dark_background);
  palette.lighter_background = b("base02", palette.lighter_background);
  palette.selection = b("base02", palette.selection);
  palette.muted = b("base03", palette.muted);
  palette.light_foreground = b("base04", palette.light_foreground);
  palette.foreground = b("base05", palette.foreground);
  palette.bright_foreground = b("base07", palette.bright_foreground);
  palette.dark_foreground = b("base03", palette.dark_foreground);
  palette.red = b("base08", palette.red);
  palette.orange = b("base09", palette.orange);
  palette.yellow = b("base0a", palette.yellow);
  palette.green = b("base0b", palette.green);
  palette.cyan = b("base0c", palette.cyan);
  palette.blue = b("base0d", palette.blue);
  palette.magenta = b("base0e", palette.magenta);
  palette.brown = b("base0f", palette.brown);
  palette.bright_red = lighten(palette.red, 0.12);
  palette.bright_green = lighten(palette.green, 0.12);
  palette.bright_yellow = lighten(palette.yellow, 0.1);
  palette.bright_cyan = lighten(palette.cyan, 0.12);
  palette.bright_blue = lighten(palette.blue, 0.12);
  palette.bright_magenta = lighten(palette.magenta, 0.12);
  palette.accent = b("base0d", palette.accent);
  palette.icon_mark = palette.accent;
  return palette;
}

export interface ExtractedCluster {
  hex: string;
  share: number;
  chroma: number;
  luminance: number;
}

export interface ExtractedPalette {
  seed: PaletteSeed;
  clusters: ExtractedCluster[];
  mode: Mode;
}

/**
 * Group the pixels of an image into a handful of colors and pick a seed the
 * rest of the palette can grow from: the dominant dark (or light) field, a
 * readable foreground, and the most present saturated color.
 *
 * Pure and deterministic, so the import can be tested without an image.
 */
export function extractPaletteFromPixels(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  clusterCount = 10,
): ExtractedPalette {
  if (width <= 0 || height <= 0 || pixels.length < 4) {
    throw new ImportError("The image has no pixels to read.");
  }
  const areas = width * height;
  const step = Math.max(1, Math.floor(Math.sqrt(areas / 24000)));
  const samples: [number, number, number][] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      const alpha = pixels[index + 3];
      if (alpha < 160) continue;
      samples.push([pixels[index], pixels[index + 1], pixels[index + 2]]);
    }
  }
  if (samples.length < 8) throw new ImportError("The image is transparent or empty.");

  // Deterministic init: spread the first centers across the sample.
  const k = Math.min(clusterCount, Math.max(2, Math.floor(samples.length / 8)));
  const centers: [number, number, number][] = [];
  for (let i = 0; i < k; i++) {
    centers.push(samples[Math.floor((i * samples.length) / k)]);
  }

  const assignments = new Int32Array(samples.length).fill(-1);
  for (let iteration = 0; iteration < 16; iteration++) {
    let moved = false;
    for (let s = 0; s < samples.length; s++) {
      const [r, g, b] = samples[s];
      let best = 0;
      let bestDistance = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const [cr, cg, cb] = centers[c];
        const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = c;
        }
      }
      if (assignments[s] !== best) {
        assignments[s] = best;
        moved = true;
      }
    }
    if (!moved) break;

    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let s = 0; s < samples.length; s++) {
      const bucket = sums[assignments[s]];
      const [r, g, b] = samples[s];
      bucket[0] += r;
      bucket[1] += g;
      bucket[2] += b;
      bucket[3] += 1;
    }
    for (let c = 0; c < centers.length; c++) {
      const [r, g, b, n] = sums[c];
      if (n > 0) centers[c] = [r / n, g / n, b / n];
    }
  }

  const counts = centers.map(() => 0);
  for (let s = 0; s < samples.length; s++) counts[assignments[s]]++;

  const toHex = (r: number, g: number, b: number) =>
    `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

  const clusters: ExtractedCluster[] = centers
    .map((center, index) => {
      const hex = toHex(center[0], center[1], center[2]);
      return {
        hex,
        share: counts[index] / samples.length,
        chroma: hexToOklch(hex).c,
        luminance: luminance(hex),
      };
    })
    .filter((cluster) => cluster.share > 0.001)
    .sort((a, b) => b.share - a.share);

  const dominant = clusters[0];
  const mode: Mode = dominant.luminance > 0.45 ? "light" : "dark";

  const backgroundCandidates = clusters.filter((cluster) => cluster.share >= 0.02);
  const background = (mode === "dark" ? backgroundCandidates : backgroundCandidates)
    .slice()
    .sort((a, b) => (mode === "dark" ? a.luminance - b.luminance : b.luminance - a.luminance))[0] ?? dominant;

  const fgCandidates = clusters
    .filter((cluster) => contrastRatio(cluster.hex, background.hex) >= 4.5)
    .sort((a, b) => contrastRatio(b.hex, background.hex) - contrastRatio(a.hex, background.hex));
  const foreground = fgCandidates[0]?.hex ?? (mode === "dark" ? "#f2f2f0" : "#1c1c1a");

  const accentCandidates = clusters
    .filter((cluster) => contrastRatio(cluster.hex, background.hex) >= 3)
    .sort((a, b) => {
      const scoreA = a.chroma * Math.sqrt(a.share + 0.01);
      const scoreB = b.chroma * Math.sqrt(b.share + 0.01);
      return scoreB - scoreA;
    });
  const accent = accentCandidates[0]?.hex ?? foreground;

  const seed: PaletteSeed = {
    mode,
    background: isHex(background.hex) ? background.hex : "#16181d",
    foreground,
    accent,
  };
  return { seed, clusters: clusters.slice(0, 12), mode };
}
