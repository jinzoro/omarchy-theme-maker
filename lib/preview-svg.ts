import { alpha, adjustOklch, mixSrgb } from "./color";
import type { Project } from "./types";

const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const mono = "JetBrainsMono Nerd Font, JetBrains Mono, DejaVu Sans Mono, monospace";
const sans = "Inter, Cantarell, DejaVu Sans, sans-serif";

/**
 * A desktop mock drawn from the palette: wallpaper wash, bar, a terminal, the
 * launcher and a notification. Used for preview.png and shown in the editor.
 */
export function renderPreviewSvg(project: Project, width = 1600, height = 900): string {
  const p = project.palette;
  const h = project.style.hyprland;
  const s = project.style.shell;
  const barH = Math.round((s.barHeight / 26) * 34);
  const accent2 = adjustOklch(p.accent, { h: 40, l: 0.02 });
  const card = p.background;
  const border = p.accent;
  const rx = Math.min(16, Math.max(0, h.rounding + 6));

  const termX = 56;
  const termY = barH + 46;
  const termW = 760;
  const termH = 452;
  const termHeader = 34;
  const lineH = 24;
  const textX = termX + 26;

  const lines: { y: number; parts: { text: string; color: string }[] }[] = [
    {
      y: termY + termHeader + 40,
      parts: [
        { text: "❯ ", color: p.accent },
        { text: "omarchy theme set ", color: p.foreground },
        { text: `"${project.displayName}"`, color: p.yellow },
      ],
    },
    {
      y: termY + termHeader + 40 + lineH,
      parts: [{ text: "applying palette · terminals · shell · wallpapers", color: p.muted }],
    },
    {
      y: termY + termHeader + 40 + lineH * 2.6,
      parts: [{ text: "// colors.toml", color: p.dark_foreground }],
    },
    {
      y: termY + termHeader + 40 + lineH * 3.4,
      parts: [
        { text: "const ", color: p.magenta },
        { text: "palette", color: p.cyan },
        { text: " = {", color: p.foreground },
      ],
    },
    {
      y: termY + termHeader + 40 + lineH * 4.2,
      parts: [
        { text: "  background", color: p.blue },
        { text: ": ", color: p.foreground },
        { text: `"${p.background}"`, color: p.green },
        { text: ",", color: p.foreground },
      ],
    },
    {
      y: termY + termHeader + 40 + lineH * 5,
      parts: [
        { text: "  foreground", color: p.blue },
        { text: ": ", color: p.foreground },
        { text: `"${p.foreground}"`, color: p.green },
        { text: ",", color: p.foreground },
      ],
    },
    {
      y: termY + termHeader + 40 + lineH * 5.8,
      parts: [
        { text: "  accent", color: p.blue },
        { text: ": ", color: p.foreground },
        { text: `"${p.accent}"`, color: p.yellow },
        { text: "  ✓", color: p.green },
        { text: " contrast 7.4:1", color: p.muted },
      ],
    },
    {
      y: termY + termHeader + 40 + lineH * 6.6,
      parts: [{ text: "};", color: p.foreground }],
    },
  ];

  const ansi = [
    p.background,
    p.red,
    p.green,
    p.yellow,
    p.blue,
    p.magenta,
    p.cyan,
    p.foreground,
    p.muted,
    p.bright_red,
    p.bright_green,
    p.bright_yellow,
    p.bright_blue,
    p.bright_magenta,
    p.bright_cyan,
    p.bright_foreground,
  ];

  const swatchSize = 26;
  const swatchGap = 6;
  const swatchY = termY + termH - 52;
  const swatches = ansi
    .map((color, index) => {
      const x = textX + index * (swatchSize + swatchGap);
      return `<rect x="${x}" y="${swatchY}" width="${swatchSize}" height="${swatchSize}" rx="5" fill="${color}" stroke="${alpha(p.foreground, 0.12)}"/>`;
    })
    .join("");

  const launcherX = 900;
  const launcherY = barH + 168;
  const launcherW = 630;
  const launcherH = 430;
  const rows = [
    { label: "Terminal", key: "↵", selected: true },
    { label: "Files", key: "↵", selected: false },
    { label: "Browser", key: "↵", selected: false },
    { label: "Theme Maker", key: "↵", selected: false },
  ];
  const rowH = 46;
  const rowsSvg = rows
    .map((row, index) => {
      const y = launcherY + 116 + index * (rowH + 6);
      const fill = row.selected ? alpha(p.accent, 0.18) : "transparent";
      const stroke = row.selected ? alpha(p.accent, 0.65) : "transparent";
      const textColor = row.selected ? p.accent : p.foreground;
      return `<g>
        <rect x="${launcherX + 18}" y="${y}" width="${launcherW - 36}" height="${rowH}" rx="8" fill="${fill}" stroke="${stroke}"/>
        <rect x="${launcherX + 32}" y="${y + 12}" width="22" height="22" rx="6" fill="${alpha(textColor, 0.18)}"/>
        <circle cx="${launcherX + 43}" cy="${y + 23}" r="5" fill="${textColor}"/>
        <text x="${launcherX + 68}" y="${y + 29}" font-family="${sans}" font-size="15" fill="${textColor}">${esc(row.label)}</text>
        <text x="${launcherX + launcherW - 46}" y="${y + 29}" font-family="${mono}" font-size="13" fill="${alpha(textColor, 0.55)}">${row.key}</text>
      </g>`;
    })
    .join("");

  const notifX = 1090;
  const notifY = barH + 34;
  const notifW = 440;
  const notifH = 118;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="wallA" cx="18%" cy="12%" r="70%">
      <stop offset="0%" stop-color="${alpha(p.accent, 0.34)}"/>
      <stop offset="100%" stop-color="${alpha(p.accent, 0)}"/>
    </radialGradient>
    <radialGradient id="wallB" cx="88%" cy="84%" r="65%">
      <stop offset="0%" stop-color="${alpha(accent2, 0.24)}"/>
      <stop offset="100%" stop-color="${alpha(accent2, 0)}"/>
    </radialGradient>
    <linearGradient id="barBorder" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.accent}"/>
      <stop offset="100%" stop-color="${accent2}"/>
    </linearGradient>
    <linearGradient id="cardBorder" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.accent}"/>
      <stop offset="100%" stop-color="${accent2}"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
  </defs>

  <rect width="${width}" height="${height}" fill="${p.background}"/>
  <rect width="${width}" height="${height}" fill="url(#wallA)"/>
  <rect width="${width}" height="${height}" fill="url(#wallB)"/>
  <rect width="${width}" height="${height}" fill="${alpha(p.darker_background, 0.22)}"/>

  <!-- bar -->
  <rect x="0" y="0" width="${width}" height="${barH}" fill="${alpha(card, 0.92)}"/>
  <rect x="0" y="${barH - 1}" width="${width}" height="1" fill="url(#barBorder)" opacity="0.85"/>
  <rect x="18" y="${barH / 2 - 5}" width="10" height="10" rx="2" fill="${p.accent}"/>
  <text x="38" y="${barH / 2 + 5}" font-family="${sans}" font-size="13" font-weight="700" fill="${p.foreground}">${esc(project.displayName)}</text>
  ${[1, 2, 3, 4, 5].map((n) => {
    const active = n === 1;
    const x = 226 + (n - 1) * 30;
    return `<g><rect x="${x}" y="${barH / 2 - 11}" width="22" height="22" rx="6" fill="${active ? alpha(p.accent, 0.18) : alpha(p.foreground, 0.04)}"/><text x="${x + 8}" y="${barH / 2 + 4}" font-family="${mono}" font-size="12" fill="${active ? p.accent : p.muted}">${n}</text></g>`;
  }).join("")}
  <text x="${width / 2}" y="${barH / 2 + 5}" text-anchor="middle" font-family="${sans}" font-size="13" fill="${p.light_foreground}">Tue 8 Dec · 11:43</text>
  ${[0, 1, 2, 3].map((i) => {
    const x = width - 210 + i * 46;
    const colors = [p.muted, p.cyan, p.green, p.accent];
    return `<rect x="${x}" y="${barH / 2 - 8}" width="34" height="16" rx="5" fill="${alpha(p.foreground, 0.08)}"><title>${esc("")}</title></rect><rect x="${x + 6}" y="${barH / 2 - 4}" width="${8 + i * 2}" height="8" rx="2" fill="${colors[i]}"/>`;
  }).join("")}

  <!-- terminal window, focused -->
  <rect x="${termX + 8}" y="${termY + 14}" width="${termW}" height="${termH}" rx="${rx}" fill="${alpha(p.darker_background, 0.7)}" filter="url(#soft)"/>
  <rect x="${termX}" y="${termY}" width="${termW}" height="${termH}" rx="${rx}" fill="${alpha(card, 0.97)}" stroke="${border}" stroke-width="${Math.max(2, h.borderSize)}"/>
  <path d="M ${termX} ${termY + termHeader} h ${termW}" stroke="${alpha(p.foreground, 0.12)}"/>
  ${[p.red, p.yellow, p.green]
    .map(
      (color, index) =>
        `<circle cx="${termX + 24 + index * 18}" cy="${termY + 17}" r="5.5" fill="${color}"/>`,
    )
    .join("")}
  <text x="${termX + termW / 2}" y="${termY + 22}" text-anchor="middle" font-family="${mono}" font-size="12" fill="${p.muted}">~/Work — zsh</text>
  ${lines
    .map(
      (line) =>
        `<text x="${textX}" y="${line.y}" font-family="${mono}" font-size="15">${line.parts
          .map(
            (part, index) =>
              `<tspan x="${index === 0 ? textX : ""}" fill="${part.color}">${esc(part.text)}</tspan>`,
          )
          .join("")}</text>`,
    )
    .join("")}
  ${swatches}

  <!-- launcher -->
  <rect x="${launcherX + 10}" y="${launcherY + 16}" width="${launcherW}" height="${launcherH}" rx="${Math.max(rx, 12)}" fill="${alpha(p.darker_background, 0.8)}" filter="url(#soft)"/>
  <rect x="${launcherX}" y="${launcherY}" width="${launcherW}" height="${launcherH}" rx="${Math.max(rx, 12)}" fill="${alpha(card, 0.96)}" stroke="url(#cardBorder)" stroke-width="2"/>
  <text x="${launcherX + 38}" y="${launcherY + 56}" font-family="${sans}" font-size="20" fill="${p.light_foreground}">Search apps…</text>
  <rect x="${launcherX + 190}" y="${launcherY + 38}" width="2" height="26" fill="${p.accent}"/>
  <path d="M ${launcherX + 22} ${launcherY + 88} h ${launcherW - 44}" stroke="${alpha(p.foreground, 0.1)}"/>
  ${rowsSvg}
  <text x="${launcherX + 22}" y="${launcherY + launcherH - 18}" font-family="${sans}" font-size="12" fill="${p.muted}">↑↓ navigate    ↵ open    esc close</text>

  <!-- notification -->
  <rect x="${notifX}" y="${notifY}" width="${notifW}" height="${notifH}" rx="${Math.max(rx, 10)}" fill="${alpha(card, 0.97)}" stroke="${p.accent}" stroke-width="2"/>
  <circle cx="${notifX + 40}" cy="${notifY + 42}" r="17" fill="${alpha(p.accent, 0.18)}"/>
  <circle cx="${notifX + 40}" cy="${notifY + 42}" r="7" fill="${p.accent}"/>
  <text x="${notifX + 70}" y="${notifY + 36}" font-family="${sans}" font-size="15" font-weight="700" fill="${p.foreground}">Theme applied</text>
  <text x="${notifX + 70}" y="${notifY + 60}" font-family="${sans}" font-size="13" fill="${p.muted}">${esc(project.displayName)} is on every app.</text>
  <text x="${notifX + notifW - 24}" y="${notifY + 30}" text-anchor="middle" font-family="${sans}" font-size="16" fill="${p.muted}">×</text>
  <rect x="${notifX + 22}" y="${notifY + notifH - 12}" width="${notifW - 44}" height="2" rx="1" fill="${alpha(p.foreground, 0.1)}"/>
  <rect x="${notifX + 22}" y="${notifY + notifH - 12}" width="${Math.round((notifW - 44) * 0.62)}" height="2" rx="1" fill="${p.accent}"/>

  <!-- unfocused window, showing the inactive border -->
  <rect x="1090" y="${barH + 214}" width="450" height="268" rx="${rx}" fill="${alpha(p.dark_background, 0.72)}" stroke="${eitherInactive(project)}" stroke-width="${Math.max(1, h.borderSize)}"/>
  <rect x="1090" y="${barH + 214}" width="450" height="30" rx="${rx}" fill="${alpha(p.foreground, 0.04)}"/>
  <text x="1110" y="${barH + 234}" font-family="${sans}" font-size="12" fill="${p.muted}">background window</text>
  <rect x="1118" y="${barH + 268}" width="394" height="10" rx="5" fill="${alpha(p.foreground, 0.08)}"/>
  <rect x="1118" y="${barH + 292}" width="300" height="10" rx="5" fill="${alpha(p.foreground, 0.06)}"/>
  <rect x="1118" y="${barH + 316}" width="340" height="10" rx="5" fill="${alpha(p.foreground, 0.06)}"/>
  <rect x="1118" y="${barH + 356}" width="120" height="26" rx="6" fill="${alpha(p.accent, 0.16)}" stroke="${alpha(p.accent, 0.5)}"/>
  <text x="1140" y="${barH + 374}" font-family="${sans}" font-size="12" fill="${p.accent}">accent</text>
</svg>`;
}

function eitherInactive(project: Project): string {
  return alpha(mixSrgb(project.palette.muted, project.palette.background, 0.2), 0.75);
}
