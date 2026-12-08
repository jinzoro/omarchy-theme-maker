import { describe, expect, it } from "vitest";
import { ImportError, extractPaletteFromPixels, paletteFromBase16, parseBase16 } from "../lib/importers";
import { isHex } from "../lib/color";

const SCHEME_JSON = JSON.stringify({
  name: "Test Night",
  base00: "1a1b26",
  base01: "16161e",
  base02: "2f3549",
  base03: "444b6a",
  base04: "787c99",
  base05: "c0caf5",
  base06: "d5d9f0",
  base07: "ffffff",
  base08: "f7768e",
  base09: "ff9e64",
  base0A: "e0af68",
  base0B: "9ece6a",
  base0C: "7dcfff",
  base0D: "7aa2f7",
  base0E: "bb9af7",
  base0F: "db4b4b",
});

const SCHEME_YAML = `scheme: "Test Night"
base00: "1a1b26"
base01: "16161e"
base02: "2f3549"
base03: "444b6a"
base04: "787c99"
base05: "c0caf5"
base06: "d5d9f0"
base07: "ffffff"
base08: "f7768e"
base09: "ff9e64"
base0A: "e0af68"
base0B: "9ece6a"
base0C: "7dcfff"
base0D: "7aa2f7"
base0E: "bb9af7"
base0F: "db4b4b"
`;

describe("base16 import", () => {
  it("reads JSON", () => {
    const scheme = parseBase16(SCHEME_JSON);
    expect(scheme.name).toBe("Test Night");
    expect(scheme.base.base00).toBe("#1a1b26");
    expect(scheme.base.base0d).toBe("#7aa2f7");
  });

  it("reads YAML", () => {
    const scheme = parseBase16(SCHEME_YAML);
    expect(scheme.name).toBe("Test Night");
    expect(scheme.base.base05).toBe("#c0caf5");
  });

  it("reads a bare list of sixteen colors", () => {
    const bare = Object.keys(JSON.parse(SCHEME_JSON))
      .filter((key) => key.startsWith("base"))
      .map((key) => (JSON.parse(SCHEME_JSON) as Record<string, string>)[key])
      .join("\n");
    const scheme = parseBase16(bare);
    expect(scheme.base.base00).toBe("#1a1b26");
    expect(scheme.base.base0f).toBe("#db4b4b");
  });

  it("refuses a scheme without a background and foreground", () => {
    expect(() => parseBase16("base01: #101010")).toThrow(ImportError);
    expect(() => parseBase16("")).toThrow(ImportError);
  });

  it("maps a scheme onto a complete palette", () => {
    const palette = paletteFromBase16(parseBase16(SCHEME_JSON));
    expect(palette.mode).toBe("dark");
    expect(palette.background).toBe("#1a1b26");
    expect(palette.foreground).toBe("#c0caf5");
    expect(palette.accent).toBe("#7aa2f7");
    expect(palette.selection).toBe("#2f3549");
    for (const value of Object.values(palette)) {
      if (typeof value === "string" && value.startsWith("#")) expect(isHex(value)).toBe(true);
    }
  });
});

function image(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = paint(x, y);
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = a;
    }
  }
  return data;
}

describe("image palette extraction", () => {
  it("picks a dark field, readable text and a saturated accent", () => {
    const pixels = image(96, 96, (x, y) => {
      if (x < 12 || y < 12) return [240, 200, 80, 255]; // accent block
      if (x > 84 || y > 84) return [235, 235, 235, 255]; // bright text block
      return [18, 20, 28, 255]; // dominant dark field
    });
    const result = extractPaletteFromPixels(pixels, 96, 96);
    expect(result.mode).toBe("dark");
    expect(result.seed.background).toBe("#12141c");
    expect(isHex(result.seed.foreground)).toBe(true);
    expect(isHex(result.seed.accent)).toBe(true);
    expect(result.clusters.length).toBeGreaterThan(1);
    expect(result.clusters.reduce((sum, cluster) => sum + cluster.share, 0)).toBeCloseTo(1, 2);
  });

  it("reads a light image as a light theme", () => {
    const pixels = image(48, 48, (x, y) => (x + y < 20 ? [30, 32, 40, 255] : [246, 241, 230, 255]));
    const result = extractPaletteFromPixels(pixels, 48, 48);
    expect(result.mode).toBe("light");
  });

  it("ignores fully transparent pixels", () => {
    const pixels = image(32, 32, () => [0, 0, 0, 0]);
    expect(() => extractPaletteFromPixels(pixels, 32, 32)).toThrow(ImportError);
  });
});
