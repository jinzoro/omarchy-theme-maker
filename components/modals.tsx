"use client";

import { useRef, useState } from "react";
import { fileToBase64 } from "@/lib/client-api";
import type { BackupEntry } from "@/lib/client-types";
import { SEED_PRESETS, paletteFromSeed } from "@/lib/palette-ops";
import { randomizeTheme } from "@/lib/randomize";
import type { Mode, Project, ThemeSummary } from "@/lib/types";
import { Modal, Toggle } from "./ui";

export function NewThemeModal({
  taken,
  onClose,
  onCreate,
}: {
  taken: string[];
  onClose: () => void;
  onCreate: (name: string, seed: { mode: Mode; background: string; foreground: string; accent: string }, label: string) => void;
}) {
  const [name, setName] = useState(uniqueName("my-theme", taken));
  const [selected, setSelected] = useState(0);
  const presets = SEED_PRESETS;

  return (
    <Modal
      title="New theme"
      subtitle="Start from one of these seeds, then tune every color. The name is also the folder name and the argument to omarchy-theme-set."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!/^[a-z0-9][a-z0-9._+-]*$/.test(name)}
            onClick={() => {
              const preset = presets[selected];
              onCreate(name, preset, preset.label);
            }}
          >
            Create theme
          </button>
        </>
      }
    >
      <div className="grid two" style={{ marginBottom: 14 }}>
        <div className="field">
          <span className="field-label">Theme name</span>
          <input
            className="input mono"
            value={name}
            spellCheck={false}
            onChange={(event) => setName(event.target.value.toLowerCase())}
            placeholder="my-theme"
          />
          <span className="tiny">Lowercase letters, digits, dots, dashes, underscores, plus. Stored as ~/.config/omarchy/themes/{name || "…"}.</span>
        </div>
        <div className="field">
          <span className="field-label">Seed</span>
          <div className="row" style={{ gap: 6 }}>
            {[presets[selected].background, presets[selected].foreground, presets[selected].accent].map((color) => (
              <span key={color} style={{ flex: 1, height: 34, borderRadius: 8, background: color, border: "1px solid var(--line-strong)" }} />
            ))}
          </div>
          <span className="tiny">{presets[selected].mode} · {presets[selected].label}</span>
        </div>
      </div>
      <div className="preset-grid">
        {presets.map((preset, index) => {
          const palette = paletteFromSeed(preset);
          return (
            <button
              type="button"
              key={preset.label}
              className="preset"
              onClick={() => setSelected(index)}
              style={index === selected ? { borderColor: "var(--accent)", boxShadow: "0 0 0 2px color-mix(in srgb, var(--accent) 18%, transparent)" } : undefined}
            >
              <span className="preset-strip">
                {[palette.background, palette.foreground, palette.accent, palette.red, palette.green, palette.blue, palette.magenta].map((color, i) => (
                  <span key={i} style={{ background: color }} />
                ))}
              </span>
              <span style={{ fontSize: 11.5, display: "flex", justifyContent: "space-between" }}>
                {preset.label}
                <span className="tiny">{preset.mode}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function OpenThemeModal({
  theme,
  current,
  taken,
  onClose,
  onOpen,
  onDuplicate,
}: {
  theme: ThemeSummary;
  current: boolean;
  taken: string[];
  onClose: () => void;
  onOpen: () => void;
  onDuplicate: (name: string) => void;
}) {
  const [name, setName] = useState(uniqueName(`${theme.name}-copy`, taken));
  return (
    <Modal
      title={theme.displayName}
      subtitle={`${theme.source === "user" ? "One of your themes" : "Bundled with Omarchy"}${current ? " · active right now" : ""}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          {theme.source === "user" ? (
            <button type="button" className="btn" onClick={onOpen}>
              Open in editor
            </button>
          ) : null}
          <button
            type="button"
            className="btn primary"
            disabled={!/^[a-z0-9][a-z0-9._+-]*$/.test(name) || taken.includes(name)}
            onClick={() => onDuplicate(name)}
          >
            Duplicate and edit
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ marginBottom: 14 }}>
        {theme.swatches.map((color, index) => (
          <span key={index} style={{ width: 34, height: 34, borderRadius: 8, background: color, border: "1px solid var(--line-strong)" }} />
        ))}
        <span className="hint" style={{ marginLeft: 6 }}>
          {theme.files.length} files · {theme.mode}
        </span>
      </div>
      {theme.problem ? <div className="hint" style={{ marginBottom: 12, color: "var(--warn)" }}>{theme.problem}</div> : null}
      {theme.cloned ? (
        <div className="hint" style={{ marginBottom: 12 }}>
          Installed from a git repository. Omarchy strips Lua, terminal and VS Code files from cloned
          themes, so duplicate it before adding those.
        </div>
      ) : null}
      <div className="field">
        <span className="field-label">Copy name</span>
        <input
          className="input mono"
          value={name}
          spellCheck={false}
          onChange={(event) => setName(event.target.value.toLowerCase())}
        />
        <span className="tiny">
          {theme.source === "stock"
            ? "Bundled themes live in /usr/share, which this app never writes to. A copy is made in your themes folder."
            : "A copy is made in your themes folder; the original is left untouched."}
        </span>
      </div>
    </Modal>
  );
}

export function ImportModal({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (dataBase64: string, name?: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);

  return (
    <Modal
      title="Import a theme"
      subtitle="A zip made by this app, by omarchy-theme-install, or a downloaded theme repository. An existing theme with the same name is backed up first."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!file || busy}
            onClick={async () => {
              if (!file) return;
              setBusy(true);
              try {
                const base64 = await fileToBase64(file);
                await onImport(base64, name.trim() || undefined);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Importing…" : "Import zip"}
          </button>
        </>
      }
    >
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        style={{ display: "none" }}
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
      <div className="dropzone" style={{ cursor: "pointer" }} onClick={() => input.current?.click()}>
        {file ? file.name : "Choose a .zip archive"}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <span className="field-label">Install as (optional)</span>
        <input
          className="input mono"
          value={name}
          placeholder="leave blank to keep the folder name"
          spellCheck={false}
          onChange={(event) => setName(event.target.value.toLowerCase())}
        />
        <span className="tiny">Must match the theme-name rules if set.</span>
      </div>
    </Modal>
  );
}

export function BackupsModal({
  backups,
  onClose,
  onRestore,
}: {
  backups: BackupEntry[];
  onClose: () => void;
  onRestore: (name: string) => void;
}) {
  return (
    <Modal
      title="Backups"
      subtitle="Every save over an existing theme, delete and import makes a copy here first. The newest 25 are kept."
      onClose={onClose}
      wide
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      {backups.length ? (
        <div className="health-list" style={{ maxHeight: 420, overflow: "auto" }}>
          {backups.map((backup) => (
            <div key={backup.name} className="row" style={{ justifyContent: "space-between", padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 7 }}>
              <span style={{ minWidth: 0 }}>
                <span className="mono" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {backup.name}
                </span>
                <span className="tiny">
                  {backup.reason || "backup"}
                  {backup.at ? ` · ${backup.at.replace("T", " ").slice(0, 19)}` : ""}
                </span>
              </span>
              <button type="button" className="btn small" onClick={() => onRestore(backup.name)}>
                Restore
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">No backups yet.</div>
      )}
    </Modal>
  );
}

export function ManageModal({
  project,
  saved,
  userTheme,
  busy,
  onClose,
  onRename,
  onDuplicate,
  onDelete,
}: {
  project: Project;
  saved: boolean;
  userTheme: boolean;
  busy: boolean;
  onClose: () => void;
  onRename: (name: string) => void;
  onDuplicate: (name: string) => void;
  onDelete: () => void;
}) {
  const [renameTo, setRenameTo] = useState(project.name);
  const [duplicateTo, setDuplicateTo] = useState(`${project.name}-copy`);
  const [confirm, setConfirm] = useState("");

  return (
    <Modal
      title="Manage this theme"
      subtitle={`${project.name} · ${project.displayName}`}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="field" style={{ marginBottom: 14 }}>
        <span className="field-label">Rename</span>
        <div className="row">
          <input
            className="input mono"
            value={renameTo}
            spellCheck={false}
            onChange={(event) => setRenameTo(event.target.value.toLowerCase())}
            disabled={!userTheme}
          />
          <button
            type="button"
            className="btn"
            disabled={!userTheme || busy || renameTo === project.name || !/^[a-z0-9][a-z0-9._+-]*$/.test(renameTo)}
            onClick={() => onRename(renameTo)}
          >
            Rename
          </button>
        </div>
        <span className="tiny">
          {userTheme
            ? "Moves the folder. The active theme cannot be renamed; switch away first."
            : "Save this theme first; stock themes cannot be renamed in place."}
        </span>
      </div>

      <div className="field" style={{ marginBottom: 14 }}>
        <span className="field-label">Duplicate to</span>
        <div className="row">
          <input
            className="input mono"
            value={duplicateTo}
            spellCheck={false}
            onChange={(event) => setDuplicateTo(event.target.value.toLowerCase())}
          />
          <button
            type="button"
            className="btn"
            disabled={!saved || busy || !/^[a-z0-9][a-z0-9._+-]*$/.test(duplicateTo)}
            onClick={() => onDuplicate(duplicateTo)}
          >
            Duplicate
          </button>
        </div>
        <span className="tiny">Copies the saved folder, including wallpapers, then opens the copy.</span>
      </div>

      <div className="field">
        <span className="field-label" style={{ color: "var(--danger)" }}>
          Delete
        </span>
        <div className="row">
          <input
            className="input mono"
            value={confirm}
            placeholder={`type ${project.name} to confirm`}
            spellCheck={false}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={!userTheme}
          />
          <button
            type="button"
            className="btn danger"
            disabled={!userTheme || busy || confirm !== project.name}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
        <span className="tiny">
          {userTheme
            ? "Backed up to ~/.config/omarchy/theme-backups first. The active theme cannot be deleted."
            : "Only themes in your own themes folder can be deleted."}
        </span>
      </div>
    </Modal>
  );
}

export function PngModal({ png, name, onClose }: { png: string; name: string; onClose: () => void }) {
  const download = () => {
    const bytes = atob(png);
    const buffer = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([buffer], { type: "image/png" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}-preview.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <Modal
      title="preview.png"
      subtitle="Written into the theme when you save with the preview toggle on. Omarchy shows it in the theme picker."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn primary" onClick={download}>
            Download PNG
          </button>
        </>
      }
    >
      <img src={`data:image/png;base64,${png}`} alt={`${name} preview`} style={{ width: "100%", borderRadius: 10, display: "block" }} />
    </Modal>
  );
}

interface RandomizeOptions {
  palette: boolean;
  terminal: boolean;
  shell: boolean;
  hyprland: boolean;
  zsh: boolean;
  starship: boolean;
  files: boolean;
  neovim: boolean;
}

export function RandomizeModal({
  project,
  onClose,
  onRandomize,
}: {
  project: Project;
  onClose: () => void;
  onRandomize: (options: RandomizeOptions) => void;
}) {
  const [options, setOptions] = useState<RandomizeOptions>({
    palette: true,
    terminal: true,
    shell: true,
    hyprland: true,
    zsh: true,
    starship: true,
    files: false,
    neovim: true,
  });

  const setOption = <K extends keyof RandomizeOptions>(key: K, value: boolean) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Modal
      title="Randomize Theme"
      subtitle="Generate a completely new theme with a cohesive color palette and matching style settings. Choose what to randomize."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--accent-2) 88%, white 4%), var(--accent-2))", borderColor: "color-mix(in srgb, var(--accent-2) 70%, black)", color: "#0a0b0d", fontWeight: 700 }}
            onClick={() => {
              onRandomize(options);
              onClose();
            }}
          >
            🎲 Randomize
          </button>
        </>
      }
    >
      <div className="grid two" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Toggle
            checked={options.palette}
            onChange={(v) => setOption("palette", v)}
            title="Color Palette"
            description="Generate a new cohesive color scheme from curated presets (background, foreground, accent, ANSI colors)."
          />
          <Toggle
            checked={options.terminal}
            onChange={(v) => setOption("terminal", v)}
            title="Terminal Style"
            description="Random font family, size, and window opacity for Alacritty, Kitty, Ghostty, and foot."
          />
          <Toggle
            checked={options.shell}
            onChange={(v) => setOption("shell", v)}
            title="Shell Style"
            description="Random bar height, font base size, spacing scale, and control border width."
          />
          <Toggle
            checked={options.hyprland}
            onChange={(v) => setOption("hyprland", v)}
            title="Hyprland Style"
            description="Random borders, gaps, rounding, blur, shadows, dimming, and window opacity."
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Toggle
            checked={options.zsh}
            onChange={(v) => setOption("zsh", v)}
            title="Zsh Configuration"
            description="Random Oh My Zsh, plugins (autosuggestions, syntax highlighting, fzf, zoxide), history settings."
          />
          <Toggle
            checked={options.starship}
            onChange={(v) => setOption("starship", v)}
            title="Starship Prompt"
            description="Random prompt format, character symbols, directory truncation, git branch and status styling."
          />
          <Toggle
            checked={options.neovim}
            onChange={(v) => setOption("neovim", v)}
            title="Neovim Palette"
            description="Generate aether.nvim colors from the palette (toggle on/off)."
          />
          <Toggle
            checked={options.files}
            onChange={(v) => setOption("files", v)}
            title="File Toggles"
            description="Randomly enable/disable which generated files the theme ships (colors.toml and preview always on)."
          />
        </div>
      </div>
      <div className="hint">
        The randomization uses curated color presets that guarantee good contrast and aesthetic cohesion. Each run produces a unique but harmonious theme.
      </div>
    </Modal>
  );
}

function uniqueName(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  for (let index = 2; index < 999; index++) {
    const candidate = `${base}-${index}`;
    if (!taken.includes(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}
