import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  ensureContrast,
  hexToOklch,
  luminance,
  mixSrgb,
  normalizeHex,
  oklchToHex,
  parseHex,
  rgbToHsl,
  hslToHex,
} from "../lib/color";

describe("color", () => {
  it("normalizes #rgb, #rrggbb and #rrggbbaa", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("aabbcc")).toBe("#aabbcc");
    expect(normalizeHex("#AABBCCDD")).toBe("#aabbcc");
    expect(normalizeHex("rgb(255, 0, 10)")).toBe("#ff000a");
    expect(normalizeHex("not a color")).toBeNull();
  });

  it("parses hex to channels", () => {
    expect(parseHex("#1e1e2e")).toEqual({ r: 30, g: 30, b: 46 });
  });

  it("computes WCAG contrast against the known extremes", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("mixes like Omarchy's template mix", () => {
    expect(mixSrgb("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixSrgb("#ff0000", "#0000ff", 1)).toBe("#0000ff");
  });

  it("round-trips through OKLCH", () => {
    for (const color of ["#1e1e2e", "#89b4fa", "#f6f1e6", "#2b2822"]) {
      const back = oklchToHex(hexToOklch(color));
      const a = parseHex(color)!;
      const b = parseHex(back)!;
      expect(Math.abs(a.r - b.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(a.g - b.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(a.b - b.b)).toBeLessThanOrEqual(1);
    }
  });

  it("moves a color until it clears a contrast floor", () => {
    const fixed = ensureContrast("#333333", "#000000", 7);
    expect(contrastRatio(fixed, "#000000")).toBeGreaterThanOrEqual(7);
    expect(ensureContrast("#ffffff", "#000000", 7)).toBe("#ffffff");
  });

  it("round-trips HSL through hex", () => {
    const hex = hslToHex(rgbToHsl({ r: 137, g: 180, b: 250 }));
    const rgb = parseHex(hex)!;
    expect(Math.abs(rgb.r - 137)).toBeLessThanOrEqual(1);
    expect(Math.abs(rgb.g - 180)).toBeLessThanOrEqual(1);
    expect(Math.abs(rgb.b - 250)).toBeLessThanOrEqual(1);
  });

  it("measures luminance from 0 to 1", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#ffffff")).toBeCloseTo(1, 5);
  });
});
