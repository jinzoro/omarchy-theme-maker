import { adjustOklch } from "./color";
import { paletteFromSeed } from "./palette-ops";
import { createProject } from "./project";
import type { Project } from "./types";

/**
 * The project the sample theme and the verification script are built from.
 * It uses every file the generator knows how to write, so the sample doubles
 * as a visual check of the whole app.
 */
export function sampleProject(): Project {
  const palette = paletteFromSeed({
    mode: "dark",
    background: "#141821",
    foreground: "#e7e4dc",
    accent: "#7aa2f7",
  });
  const base = createProject("theme-maker-sample", "dark", palette);
  return {
    ...base,
    displayName: "Theme Maker Sample",
    description:
      "A dark blue theme made with Omarchy Theme Maker: soft surfaces, a clear blue accent, and every optional file enabled as a reference.",
    style: {
      terminal: { fontFamily: "", fontSize: 9.5, opacity: 0.96 },
      shell: { barHeight: 28, fontBaseSize: 12, spacingScale: 1, borderWidth: 1 },
      hyprland: {
        borderSize: 2,
        activeGradientAngle: 45,
        inactiveGradientAngle: 45,
        gapsIn: 5,
        gapsOut: 10,
        rounding: 8,
        blur: true,
        blurSize: 6,
        blurPasses: 2,
        shadow: true,
        shadowRange: 18,
        dimInactive: true,
        dimStrength: 0.12,
        activeOpacity: 0.98,
        inactiveOpacity: 0.96,
      },
      vscodeExtension: "",
      neovim: true,
      zsh: {
        ohMyZsh: true,
        autosuggestions: true,
        syntaxHighlighting: true,
        completions: true,
        fzf: true,
        zoxide: true,
        customAliases: "",
        histfile: "",
        histsize: 50000,
        savehist: 50000,
      },
      starship: {
        format: "[$directory$git_branch$git_status]($style)$character",
        addNewline: true,
        commandTimeout: 200,
        character: {
          successSymbol: "[❯](bold cyan)",
          errorSymbol: "[✗](bold cyan)",
          vicmdSymbol: "[❮](bold cyan)",
        },
        directory: {
          truncationLength: 2,
          truncationSymbol: "…/",
          repoRootStyle: "bold cyan",
          repoRootFormat: "[$repo_root]($repo_root_style)[$path]($style)[$read_only]($read_only_style) ",
        },
        gitBranch: {
          format: "[$branch]($style) ",
          style: "italic cyan",
        },
        gitStatus: {
          format: "[$all_status]($style)",
          style: "cyan",
          ahead: "⇡${count} ",
          diverged: "⇕⇡${ahead_count}⇣${behind_count} ",
          behind: "⇣${count} ",
          conflicted: " ",
          upToDate: " ",
          untracked: "? ",
          modified: " ",
          staged: "",
        },
      },
    },
    files: {
      preview: true,
      shell: true,
      lock: true,
      hyprland: true,
      alacritty: true,
      kitty: true,
      ghostty: true,
      foot: true,
      btop: true,
      chromium: true,
      // Omarchy's generated vscode-theme.json already covers VS Code. An
      // extension name here would try to install a real extension on apply.
      vscode: false,
      neovim: true,
      keyboard: true,
      lightModeMarker: false,
      zsh: true,
      starship: true,
    },
  };
}

const WALLPAPERS = [
  { name: "1-aurora.png", secondary: "accent", angle: -18 },
  { name: "2-dusk.png", secondary: "magenta", angle: 24 },
] as const;

/** Two wallpapers drawn from the sample palette, as SVGs to rasterize. */
export function sampleWallpapers(project: Project): { name: string; svg: string }[] {
  const p = project.palette;
  return WALLPAPERS.map((wallpaper, index) => {
    const second = wallpaper.secondary === "accent" ? adjustOklch(p.accent, { h: 40, l: 0.02 }) : p.magenta;
    const third = index === 0 ? p.cyan : p.accent;
    return {
      name: wallpaper.name,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 3840 2160">
  <defs>
    <radialGradient id="a" cx="18%" cy="12%" r="80%">
      <stop offset="0" stop-color="${p.accent}" stop-opacity="0.62" />
      <stop offset="1" stop-color="${p.accent}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="b" cx="88%" cy="88%" r="72%">
      <stop offset="0" stop-color="${second}" stop-opacity="0.5" />
      <stop offset="1" stop-color="${second}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="c" cx="62%" cy="18%" r="48%">
      <stop offset="0" stop-color="${third}" stop-opacity="0.22" />
      <stop offset="1" stop-color="${third}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="veil" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.background}" stop-opacity="0" />
      <stop offset="0.62" stop-color="${p.background}" stop-opacity="0.35" />
      <stop offset="1" stop-color="${p.darker_background}" stop-opacity="0.7" />
    </linearGradient>
    <pattern id="dots" width="48" height="48" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="${p.foreground}" fill-opacity="0.08" />
    </pattern>
  </defs>
  <rect width="3840" height="2160" fill="${p.background}" />
  <rect width="3840" height="2160" fill="url(#c)" />
  <rect width="3840" height="2160" fill="url(#a)" />
  <rect width="3840" height="2160" fill="url(#b)" />
  <rect width="3840" height="2160" fill="url(#dots)" />
  <g transform="translate(1920 1080) rotate(${wallpaper.angle})">
    <circle r="430" fill="none" stroke="${p.foreground}" stroke-opacity="0.08" stroke-width="2" />
    <circle r="300" fill="none" stroke="${p.accent}" stroke-opacity="0.3" stroke-width="3" />
    <circle r="188" fill="none" stroke="${second}" stroke-opacity="0.44" stroke-width="3" />
    <circle r="86" fill="${p.background}" fill-opacity="0.35" stroke="${p.accent}" stroke-opacity="0.7" stroke-width="4" />
    <path d="M-430 0h860M0-430v860" stroke="${p.foreground}" stroke-opacity="0.06" stroke-width="2" />
  </g>
  <rect width="3840" height="2160" fill="url(#veil)" />
</svg>`,
    };
  });
}
