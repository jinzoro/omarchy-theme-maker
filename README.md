# Omarchy Theme Maker

Design an Omarchy theme visually, see it before you apply it, validate every generated file, apply it in one click, and export it as a zip or git-ready folder.

It is a local web app: the server binds `127.0.0.1:4173`, reads your Omarchy install, and writes only into your own theme folders. No accounts, no cloud, no telemetry, no outbound requests.

![Omarchy Theme Maker](docs/app.png)

---

## What it covers

Omarchy 4.x renders most apps from a theme's `colors.toml`. Theme Maker edits that palette and, when you want to go further, generates every per-app file this Omarchy version understands.

| Surface | What the app does |
| --- | --- |
| Palette | All 26 `colors.toml` keys, with seed derivation, per-color overrides, hue/lightness preview and WCAG contrast checks |
| Terminal | Alacritty, Kitty, Ghostty, foot — optional full palettes plus font family, size and opacity |
| Hyprland | Optional `hyprland.lua`: border gradient angle, gaps, rounding, blur, shadows, dimming, opacity |
| Shell | Optional `shell.toml` and `shell.lock.toml`: bar size, type scale, spacing, controls, popups, launcher, notifications, lock screen |
| btop | Optional `btop.theme` |
| Chromium | Optional `chromium.theme` |
| VS Code | The generated `vscode-theme.json` comes from Omarchy; optionally point `vscode.json` at a published extension instead |
| Neovim | Optional `neovim.lua` (aether.nvim spec built from the palette) |
| Keyboard | Optional `keyboard.rgb` |
| Lock screen / shell | Folded into `shell.toml`; a separate lock override is available |
| GTK / icons | Follows `mode`; icons are chosen in Omarchy with `omarchy icons set`. The app explains this rather than pretending to set them |
| Wallpapers | Add, preview, reorder and remove images/video loops; numbered in `backgrounds/` |
| `preview.png` | Rendered from the same palette by the app, written into the theme for Omarchy's picker |
| Everything else | Claude, Helix, Obsidian, Pi, Hermes, Fcitx5, Qt, Gum, t3code, Herdr, the Hyprland share picker and the rest are rendered by Omarchy from `colors.toml`; the Apps panel lists them |

The Apps panel is explicit about the difference between **files this theme ships** and **files Omarchy renders for you**. Shipping a file is an override, so all of them are off by default except `preview.png`.

---

## Requirements

- Omarchy 4.x (`/usr/share/omarchy`, `omarchy-theme-set` on `PATH`)
- Node.js 20.9 or newer and npm
- `rsvg-convert` (librsvg) or ImageMagick `magick` for `preview.png`
- `luac` (Lua) to compile-check `hyprland.lua` / `neovim.lua`

The app detects missing tools, still lets you design and export, and says what is unavailable instead of failing silently.

## Install and run

```bash
cd omarchy-theme-maker
npm install
npm run dev
```

Open <http://127.0.0.1:4173>.

For the production build:

```bash
npm run build
npm run start
```

To put it on the Omarchy launcher:

```bash
npm run install:desktop
```

That writes one file, `~/.local/share/applications/omarchy-theme-maker.desktop`, and points it at `scripts/launch.sh`. The launcher builds once if needed, starts the server in the background, and opens the page.

---

## Using it

1. **Start** from a bundled theme, one of the seeds, an image, a base16 scheme, a pasted `colors.toml`, or a blank theme.
2. **Palette** — set background, foreground and accent, then *Derive everything*. Every derived text color is pushed above its contrast floor. Individual colors can be overridden; *Auto* puts one back.
3. **Style** — terminal font/opacity, shell bar and type scale, Hyprland chrome.
4. **Apps & files** — turn on the overrides you actually want. The right-hand pane shows exactly what will be written.
5. **Wallpapers** — drop images or video loops; the first is what Omarchy uses.
6. **Save** (or `Ctrl/Cmd+S`) writes the theme into `~/.config/omarchy/themes/<name>/`.
7. **Apply** runs `omarchy-theme-set <name>` and streams the result. **Revert** returns to the theme that was active before the last apply.
8. **Export zip** produces `<name>.zip` with a top-level folder, installable with `omarchy theme install <path-or-url>`.

`Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z` undo and redo; the toolbar names each step. Edits autosave as a draft, so reloading the page does not lose work.

### Theme health

The inspector continuously validates every generated file:

- TOML through `smol-toml`, JSON through `JSON.parse`, CSS by balance, Lua by a syntax pass and `luac -p`
- path traversal, NUL bytes, leftover `{{ template }}` placeholders
- per-app shape checks (Kitty/Ghostty/btop/foot/Chromium/keyboard/VS Code)
- WCAG thresholds matching `omarchy agent look theme`: foreground ≥ 7:1, accent/red/green/yellow/blue/dark foreground ≥ 3:1, foreground on selection ≥ 4.5:1, dark themes must stay dark

A theme with errors is not written. **Fix contrast** nudges failing colors until they clear the floor while keeping their hue.

### Loading, duplicating and deleting

The rail lists your themes and Omarchy's bundled themes. Bundled themes open read-only as a copy; duplicate one to edit it. Themes installed from a git clone are protected: the app refuses to write through them unless you explicitly duplicate, because Omarchy strips code-bearing files on updates.

---

## What is written, and where

The only places the app writes:

```
~/.config/omarchy/themes/<name>/     the theme (colors.toml + the files you enable + backgrounds/)
~/.config/omarchy/theme-backups/     a copy before every overwrite, delete, import or restore (newest 25)
~/.config/omarchy/theme-maker/       drafts and the app's own apply history
```

Safety rules:

- A stock theme in `/usr/share/omarchy` is never modified.
- An existing user theme is copied to `theme-backups/` before it is overwritten.
- Symlinked theme folders are refused, so the app never writes through a link into a working copy.
- Theme names must match `^[a-z0-9][a-z0-9._+-]*$`, at most 64 characters, with no `..`.
- Writes are atomic (temp file + rename); stale files from a previous save of the same theme are removed only if the app generated them.
- Zip import rejects absolute paths, `..` traversal and entries deeper than `backgrounds/`.
- Applying and reverting is just `omarchy-theme-set`; the app adds no hidden hooks.

### How Omarchy compatibility was derived

This build was made against an installed Omarchy package `4.6.0-1` (the upstream `/usr/share/omarchy/version` file says `4.0.0.alpha`). The generators were checked against the real install, not guessed:

- `omarchy-theme-set` staging, denied files for git-cloned themes, background handling and preview behavior
- `omarchy-theme-set-templates` token/mix/gradient semantics
- every file in `/usr/share/omarchy/default/themed/*.tpl`
- the shell's QML color reader and `shell.<section>.toml` override folding
- the contrast and background checks in `omarchy-agent-look-theme`

Waybar, Walker, Mako and SwayOSD no longer exist in Omarchy 4; their colors come from `shell.toml` now, so the app does not generate their old CSS files. If you are on an older release, the optional `light.mode` marker is available.

---

## Tests

```bash
npm run typecheck
npm run test
```

`tests/` contains 47 tests across seven files:

- `color.test.ts` — hex parsing, sRGB mix, HSL/OKLCH round-trips, luminance, WCAG contrast, contrast repair
- `palette.test.ts` — full derivation, contrast floors, light/dark twins, partial palettes, validation
- `importers.test.ts` — base16 JSON/YAML/bare lists, image clustering, transparent images
- `generate.test.ts` — every generator, toggle behavior, VS Code descriptor rules
- `validate.test.ts` — every generated file validates; broken TOML/JSON/CSS/placeholder/path cases fail
- `history.test.ts` — undo/redo, branch dropping, bounded history
- `safety.test.ts` — slug rules, traversal refusal, writes only inside a temporary HOME, backup on overwrite

The validation test compiles the generated Lua with `luac`, so a broken Hyprland override cannot pass silently.

---

## Sample theme

`samples/theme-maker-sample/` is generated by the app's own generator, not hand-written:

![Sample theme preview](samples/theme-maker-sample/preview.png)

```bash
npm run sample      # writes samples/theme-maker-sample/
npm run verify      # validates it and runs omarchy agent look theme
npm run verify -- --apply
```

`--apply` installs the sample into your themes folder (backing up any previous copy), applies it with `omarchy-theme-set` in headless mode, confirms the active theme and staged files, then restores whatever theme was active before. It was run on this machine:

```
omarchy-theme-set theme-maker-sample  → exit 0
active theme                          → theme-maker-sample
staged colors.toml, shell.toml, hyprland.lua, vscode-theme.json, preview.png
restored                              → catppuccin
omarchy agent look theme              → no problems
```

The sample enables every override, ships two generated wallpapers, a 1600×900 `preview.png`, a README and an MIT license. It is a working reference for the file formats.

---

## Project layout

```
omarchy-theme-maker/
  app/
    page.tsx, layout.tsx, globals.css, icon.svg
    api/state/route.ts        machine + theme inventory
    api/themes/route.ts       read/save/validate/preview/export/import/apply/revert/backups/wallpapers/drafts
    api/file/route.ts         safe preview.png and wallpaper serving
  components/
    studio.tsx                app state, draft autosave, shortcuts, apply/revert
    rail.tsx                  themes, stock/user split, drafts
    palette-panel.tsx         seeds, presets, image/base16/colors.toml import
    style-panel.tsx           terminal, shell, Hyprland, editor settings
    apps-panel.tsx            file toggles, auto-rendered surfaces, output viewer
    wallpapers-panel.tsx      add/preview/reorder/remove
    preview-panel.tsx         desktop and lock-screen mocks + PNG view
    inspector.tsx             health, contrast, apply, export, backups, paths
    modals.tsx                new/open/import/manage/backups/PNG
    ui.tsx                    color field, sliders, toggles, segmented, contrast pills
    use-project-history.ts    coalesced undo/redo hook
  lib/
    color.ts                  sRGB/HSL/OKLCH, contrast, repair
    palette.ts, palette-ops.ts palette keys, derivation, presets, validation
    types.ts                  Project, styles, file toggles, Omarchy inventory
    project.ts                defaults, slug rules, normalization
    generate.ts               every file template
    validate.ts               TOML/JSON/CSS/Lua/app-format validation
    omarchy.ts                all filesystem + omarchy-theme-set integration
    preview-svg.ts, preview.ts, image.ts   SVG mock and PNG rasterization
    importers.ts              base16 and deterministic image extraction
    history.ts                undo/redo model
    sample.ts                 the reference project and its wallpapers
  scripts/
    generate-sample.ts        writes samples/theme-maker-sample
    verify-theme.ts           validate + look + optional real apply/restore
    launch.sh                 start-if-needed and open
    install-desktop-entry.sh  app launcher entry
  samples/theme-maker-sample/ generated reference theme
  docs/app.png              screenshot of the app
  tests/
```

### How the pieces talk

The browser never touches the filesystem. React state holds a normalized `Project`; every change is debounced, validated by `POST /api/themes` (`validate`) and drawn in the mock. Saving sends the same project to `save`, which regenerates the files server-side, validates them again, makes a backup, and writes atomically. The client only renders JSON, so a crafted request cannot name an arbitrary path: the server re-derives every path from a validated slug.

Preview PNGs are built as SVG and rasterized with `rsvg-convert` (falling back to ImageMagick), so no headless browser is needed.

---

## Known limits

- Applying a theme changes the live desktop. The app runs the real `omarchy-theme-set`; use **Revert** or restore from Backups if you change your mind.
- GTK and icon themes are not written as files. Omarchy derives GTK from `mode`; icons are a separate `omarchy icons set` choice.
- Bundled themes cannot be edited in place. Duplicate first.
- A theme installed from a git clone is protected from overwrite; duplicate it to make it yours.
- `preview.png` needs librsvg or ImageMagick. Everything else works without it.
- The sample's wallpapers are generated abstractions, not photographs; use the Wallpapers panel to add your own.

## Privacy

Everything stays on this machine. The app makes no network requests, has no analytics, no accounts and no update check. The only subprocesses it runs are `omarchy-theme-set`, `rsvg-convert`/`magick`, and `luac`.

## Contributing

Issues and pull requests are welcome. Run `npm run typecheck` and `npm test` before opening a pull request; CI also builds the app on Node 22. The generated Lua is compile-checked with `luac`, and `preview.png` needs `rsvg-convert` or ImageMagick.

## License

MIT. The generated sample theme is also MIT, so you can publish it as a starting point.
