/**
 * Color math shared by the generators, the preview renderer and the editor.
 *
 * Everything the app writes is plain sRGB hex, because that is what
 * `colors.toml` holds and what Omarchy's template renderer substitutes. OKLCH
 * is only used to derive shades and to keep derived colors readable.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export interface OKLCH {
  l: number;
  c: number;
  h: number;
}

const HEX_RE = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_RE = /^rgba?\(\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})(?:\s*,\s*[0-9.]+\s*)?\)$/i;

export function isHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

/** Normalize #rgb, #rrggbb and #rrggbbaa to lowercase #rrggbb. */
export function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  const rgb = RGB_RE.exec(trimmed);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map((n) => clamp(Math.round(Number(n)), 0, 255));
    return toHex({ r, g, b });
  }
  const match = HEX_RE.exec(trimmed);
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (hex.length === 8) hex = hex.slice(0, 6);
  return `#${hex.toLowerCase()}`;
}

export function parseHex(value: string): RGB | null {
  const hex = normalizeHex(value);
  if (!hex) return null;
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

export function toHex({ r, g, b }: RGB): string {
  const part = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** sRGB mix, rounded like Omarchy's template `mix` function. */
export function mixSrgb(a: string, b: string, amount: number): string {
  const start = parseHex(a);
  const end = parseHex(b);
  if (!start || !end) return a;
  const t = clamp(amount, 0, 1);
  return toHex({
    r: start.r * (1 - t) + end.r * t,
    g: start.g * (1 - t) + end.g * t,
    b: start.b * (1 - t) + end.b * t,
  });
}

export function mixHex(a: string, b: string, amount: number): string {
  return mixSrgb(a, b, amount);
}

export function lighten(color: string, amount: number): string {
  return mixSrgb(color, "#ffffff", amount);
}

export function darken(color: string, amount: number): string {
  return mixSrgb(color, "#000000", amount);
}

export function alpha(color: string, alphaValue: number): string {
  const rgb = parseHex(color);
  if (!rgb) return color;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${clamp(alphaValue, 0, 1)})`;
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToHex({ h, s, l }: HSL): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return toHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 });
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(channel: number): number {
  const c = clamp(channel, 0, 1);
  return c <= 0.0031308 ? c * 12.92 * 255 : (1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255;
}

export function hslToRgb(hsl: HSL): RGB {
  const hex = hslToHex(hsl);
  return parseHex(hex) ?? { r: 0, g: 0, b: 0 };
}

export function hexToOklch(color: string): OKLCH {
  const rgb = parseHex(color) ?? { r: 0, g: 0, b: 0 };
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const chroma = Math.sqrt(A * A + B * B);
  let hue = (Math.atan2(B, A) * 180) / Math.PI;
  if (hue < 0) hue += 360;
  return { l: L, c: chroma, h: hue };
}

export function oklchToHex({ l, c, h }: OKLCH): string {
  const L = clamp(l, 0, 1);
  const C = Math.max(0, c);
  const H = ((h % 360) + 360) % 360;
  const rad = (H * Math.PI) / 180;
  const A = Math.cos(rad) * C;
  const B = Math.sin(rad) * C;

  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const b = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  return toHex({
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  });
}

/** Shift a color in OKLCH and clamp it back into sRGB. */
export function adjustOklch(
  color: string,
  change: { l?: number; c?: number; h?: number; lSet?: number; cSet?: number; hSet?: number },
): string {
  const base = hexToOklch(color);
  return oklchToHex({
    l: change.lSet ?? base.l + (change.l ?? 0),
    c: change.cSet ?? base.c + (change.c ?? 0),
    h: change.hSet ?? base.h + (change.h ?? 0),
  });
}

export function luminance(color: string): number {
  const rgb = parseHex(color);
  if (!rgb) return 0;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Move `color` in lightness until it reaches `ratio` against `background`.
 * Keeps hue and chroma, tries the direction away from the background first.
 */
export function ensureContrast(color: string, background: string, ratio: number): string {
  if (contrastRatio(color, background) >= ratio) return color;
  const bgL = hexToOklch(background).l;
  const base = hexToOklch(color);
  const away = bgL > 0.5 ? -1 : 1;
  let best = color;
  for (let step = 1; step <= 100; step++) {
    for (const direction of [away, -away]) {
      const l = clamp(base.l + direction * step * 0.01, 0, 1);
      const candidate = oklchToHex({ l, c: base.c, h: base.h });
      if (contrastRatio(candidate, background) >= ratio) return candidate;
      best = candidate;
    }
  }
  return best;
}

export function bestTextOn(background: string): string {
  return contrastRatio("#ffffff", background) >= contrastRatio("#000000", background)
    ? "#ffffff"
    : "#000000";
}

export function isValidColor(value: unknown): boolean {
  return typeof value === "string" && parseHex(value) !== null;
}
