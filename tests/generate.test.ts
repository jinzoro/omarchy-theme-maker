import { describe, expect, it } from "vitest";
import { parse as parseToml } from "smol-toml";
import { createProject } from "../lib/project";
import { paletteFromSeed, SEED_PRESETS } from "../lib/palette-ops";
import {
  alacrittyToml,
  btopTheme,
  chromiumTheme,
  colorsToml,
  generateThemeFiles,
  ghosttyConf,
  hyprlandLua,
  keyboardRgb,
  kittyConf,
  neovimLua,
  shellLockToml,
  shellToml,
  vscodeJson,
} from "../lib/generate";
import type { Project } from "../lib/types";

function project(overrides: Partial<Project> = {}): Project {
  const base = createProject("generated-test", "dark", paletteFromSeed(SEED_PRESETS[0]));
  return {
    ...base,
    displayName: "Generated Test",
    style: { ...base.style, vscodeExtension: "acme.acme-theme" },
    files: { ...base.files, preview: false },
    ...overrides,
  };
}

describe("generators", () => {
  it("writes a colors.toml with every key Omarchy needs", () => {
    const p = project();
    const text = colorsToml(p);
    const parsed = parseToml(text) as Record<string, string>;
    expect(parsed.mode).toBe("dark");
    for (const key of [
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
    ]) {
      expect(parsed[key], key).toBe(p.palette[key as keyof typeof p.palette]);
    }
  });

  it("writes terminal formats that point at the palette", () => {
    const p = project();
    expect(alacrittyToml(p)).toContain(p.palette.background);
    expect(kittyConf(p)).toContain(`background ${p.palette.background}`.replace("#", "#"));
    expect(ghosttyConf(p)).toContain("background =");
    expect(btopTheme(p)).toContain("theme[main_bg]");
    expect(chromiumTheme(p).trim()).toMatch(/^\d+,\d+,\d+$/);
    expect(keyboardRgb(p).trim()).toMatch(/^[0-9a-f]{6}$/);
  });

  it("writes a shell override with the style values", () => {
    const p = project({
      style: {
        ...project().style,
        shell: { barHeight: 34, fontBaseSize: 14, spacingScale: 1.2, borderWidth: 2 },
      },
    });
    const parsed = parseToml(shellToml(p)) as Record<string, Record<string, unknown>>;
    expect(parsed.bar["size-horizontal"]).toBe(34);
    expect(parsed.font["base-size"]).toBe(14);
    expect(parsed.spacing.scale).toBe(1.2);
    const lock = parseToml(shellLockToml(p)) as Record<string, unknown>;
    expect(lock.placeholder).toBeTruthy();
    expect(lock["text-error"]).toBe(p.palette.red);
  });

  it("writes a Hyprland Lua override with chrome values", () => {
    const p = project({
      style: {
        ...project().style,
        hyprland: {
          ...project().style.hyprland,
          borderSize: 3,
          rounding: 12,
          gapsOut: 18,
          blur: true,
        },
      },
    });
    const lua = hyprlandLua(p);
    expect(lua).toContain("border_size = 3");
    expect(lua).toContain("rounding = 12");
    expect(lua).toContain("gaps_out = 18");
    expect(lua).toContain("enabled = true");
  });

  it("writes editor and app overrides from the project", () => {
    const p = project();
    const descriptor = JSON.parse(vscodeJson(p)) as { name: string; extension: string };
    expect(descriptor).toEqual({ name: "Generated Test", extension: "acme.acme-theme" });
    expect(neovimLua(p)).toContain("aether");
    expect(neovimLua(p)).toContain(p.palette.accent);
  });

  it("only generates the files that are enabled", () => {
    const p = project();
    expect(generateThemeFiles(p).map((file) => file.path)).toEqual(["colors.toml"]);

    const all = project({ files: { ...p.files, shell: true, lock: true, hyprland: true, alacritty: true, kitty: true, ghostty: true, foot: true, btop: true, chromium: true, vscode: true, neovim: true, keyboard: true } });
    expect(generateThemeFiles(all).map((file) => file.path)).toEqual([
      "colors.toml",
      "shell.toml",
      "shell.lock.toml",
      "hyprland.lua",
      "alacritty.toml",
      "kitty.conf",
      "ghostty.conf",
      "foot.ini",
      "btop.theme",
      "chromium.theme",
      "vscode.json",
      "neovim.lua",
      "keyboard.rgb",
    ]);
  });

  it("does not write vscode.json without an extension", () => {
    const p = project({ style: { ...project().style, vscodeExtension: "" }, files: { ...project().files, vscode: true } });
    expect(generateThemeFiles(p).map((file) => file.path)).not.toContain("vscode.json");
  });
});
