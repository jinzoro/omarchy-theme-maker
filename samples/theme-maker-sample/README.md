# Theme Maker Sample

A dark blue theme made with Omarchy Theme Maker: soft surfaces, a clear blue accent, and every optional file enabled as a reference.

Make on 2026-12-08 with Omarchy Theme Maker.

## Install

```bash
mkdir -p ~/.config/omarchy/themes
cp -r theme-maker-sample ~/.config/omarchy/themes/
omarchy theme set "theme-maker-sample"
```

Or push this folder to a git repository and install it with:

```bash
omarchy theme install https://github.com/you/theme-maker-sample.git
```

The palette lives in `colors.toml`; Omarchy renders the terminals, shell,
btop, Neovim, VS Code, browser and boot splash from it. A file shipped beside
it replaces the generated one, so the extra files here are deliberate overrides.

Wallpapers belong in `backgrounds/`, named `1-<name>.jpg`, `2-<name>.jpg`,
and so on.
