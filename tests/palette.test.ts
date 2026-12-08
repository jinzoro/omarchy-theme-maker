import { describe, expect, it } from "vitest";
import { contrastRatio, isHex, luminance } from "../lib/color";
import { COLOR_KEYS } from "../lib/palette";
import {
  SEED_PRESETS,
  counterpartPalette,
  normalizePalette,
  paletteFromSeed,
  validatePalette,
} from "../lib/palette-ops";

describe("palette derivation", () => {
  it("fills every color from three seed colors", () => {
    for (const preset of SEED_PRESETS) {
      const palette = paletteFromSeed(preset);
      expect(palette.mode).toBe(preset.mode);
      for (const key of COLOR_KEYS) expect(isHex(palette[key]), `${preset.label}: ${key}`).toBe(true);
      expect(palette.background).toBe(preset.background);
      expect(palette.foreground).toBe(preset.foreground);
    }
  });

  it("keeps body text at 7:1 and accents at 3:1", () => {
    for (const preset of SEED_PRESETS) {
      const palette = paletteFromSeed(preset);
      expect(contrastRatio(palette.foreground, palette.background)).toBeGreaterThanOrEqual(7);
      for (const key of ["accent", "red", "green", "yellow", "blue"] as const) {
        expect(contrastRatio(palette[key], palette.background)).toBeGreaterThanOrEqual(3);
      }
      expect(contrastRatio(palette.foreground, palette.selection)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps dark themes dark and light themes light", () => {
    const dark = paletteFromSeed(SEED_PRESETS[0]);
    const light = paletteFromSeed(SEED_PRESETS.find((preset) => preset.mode === "light")!);
    expect(luminance(dark.background)).toBeLessThan(0.1);
    expect(luminance(light.background)).toBeGreaterThan(0.7);
  });

  it("builds the opposite twin with the same hues", () => {
    const dark = paletteFromSeed(SEED_PRESETS[0]);
    const light = counterpartPalette(dark);
    expect(light.mode).toBe("light");
    expect(luminance(light.background)).toBeGreaterThan(0.7);
    const darkAgain = counterpartPalette(light);
    expect(darkAgain.mode).toBe("dark");
    expect(luminance(darkAgain.background)).toBeLessThan(0.1);
  });

  it("imports partial palettes and keeps explicit values", () => {
    const palette = normalizePalette({
      mode: "dark",
      background: "#101418",
      foreground: "#f0f0f0",
      accent: "#ff5566",
      red: "#ff0000",
    });
    expect(palette.red).toBe("#ff0000");
    expect(palette.background).toBe("#101418");
    expect(isHex(palette.muted)).toBe(true);
  });

  it("reports broken colors and wrong modes", () => {
    const broken = { ...paletteFromSeed(SEED_PRESETS[0]), accent: "blue", mode: "dusk" as never };
    const issues = validatePalette(broken);
    expect(issues.some((issue) => issue.code === "palette.bad-hex")).toBe(true);
    expect(issues.some((issue) => issue.code === "palette.mode")).toBe(true);
  });

  it("warns when a dark theme has a light background", () => {
    const palette = { ...paletteFromSeed(SEED_PRESETS[0]), background: "#f6f1e6" };
    const issues = validatePalette(palette);
    expect(issues.some((issue) => issue.code === "mode.mismatch")).toBe(true);
  });
});
