"use client";

import { useRef, useState } from "react";
import { parse as parseToml } from "smol-toml";
import { isHex, normalizeHex } from "@/lib/color";
import {
  parseBase16,
  paletteFromBase16,
  extractPaletteFromPixels,
  ImportError,
} from "@/lib/importers";
import { SEED_PRESETS, counterpartPalette, normalizePalette, paletteFromSeed } from "@/lib/palette-ops";
import { PALETTE_FIELDS, type Palette, type PaletteField, type PaletteKey } from "@/lib/palette";
import type { Mode, Project } from "@/lib/types";
import { ColorField, Modal, Segmented } from "./ui";

type ChangeProject = (updater: (project: Project) => Project, label: string, coalesce?: string) => void;

const GROUPS: { id: PaletteField["group"]; title: string; sub: string }[] = [
  { id: "surface", title: "Surfaces", sub: "The background stack, selection and wells." },
  { id: "text", title: "Text", sub: "Body, emphasis, secondary and dimmed text." },
  { id: "accent", title: "Accents", sub: "Focus and syntax colors. These carry meaning." },
  { id: "bright", title: "Bright ANSI", sub: "The second half of the 16-color terminal palette." },
];

export function PalettePanel({
  project,
  onChange,
  onReplacePalette,
  onToast,
}: {
  project: Project;
  onChange: ChangeProject;
  onReplacePalette: (palette: Palette, label: string) => void;
  onToast: (message: string, kind?: "ok" | "error") => void;
}) {
  const [modal, setModal] = useState<null | "image" | "base16" | "colors">(null);
  const palette = project.palette;

  const setColor = (key: PaletteKey, value: string, coalesce?: string) => {
    onChange(
      (current) => ({ ...current, palette: { ...current.palette, [key]: value } }),
      `edit ${PALETTE_FIELDS.find((field) => field.key === key)?.label.toLowerCase() ?? key}`,
      coalesce,
    );
  };

  const deriveAll = (seed: { mode: Mode; background: string; foreground: string; accent: string }) => {
    onReplacePalette(paletteFromSeed(seed), "derive palette from the seed colors");
  };

  const seed = {
    mode: palette.mode,
    background: palette.background,
    foreground: palette.foreground,
    accent: palette.accent,
  };

  return (
    <>
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Seed</div>
            <div className="card-sub">
              Pick three colors. Omarchy Theme Maker grows the other {PALETTE_FIELDS.length - 3} from them,
              then keeps every text color above its contrast floor.
            </div>
          </div>
          <div className="card-actions">
            <Segmented
              label="Theme mode"
              value={palette.mode}
              options={[
                { value: "dark", label: "Dark" },
                { value: "light", label: "Light" },
              ]}
              onChange={(mode) =>
                onChange((current) => ({ ...current, palette: { ...current.palette, mode } }), `switch to ${mode} mode`)
              }
            />
          </div>
        </div>

        <div className="grid three" style={{ marginBottom: 12 }}>
          <SeedColor
            label="Background"
            value={palette.background}
            onChange={(value, coalesce) => setColor("background", value, coalesce)}
          />
          <SeedColor
            label="Foreground"
            value={palette.foreground}
            onChange={(value, coalesce) => setColor("foreground", value, coalesce)}
          />
          <SeedColor
            label="Accent"
            value={palette.accent}
            onChange={(value, coalesce) => setColor("accent", value, coalesce)}
          />
        </div>

        <div className="row wrap">
          <button type="button" className="btn primary" onClick={() => deriveAll(seed)}>
            Derive everything
          </button>
          <button
            type="button"
            className="btn"
            onClick={() =>
              onReplacePalette(
                counterpartPalette(palette),
                `make the ${palette.mode === "dark" ? "light" : "dark"} twin`,
              )
            }
            title="Keep the hues, flip the lightness of surfaces and text"
          >
            {palette.mode === "dark" ? "Light twin" : "Dark twin"}
          </button>
          <button type="button" className="btn" onClick={() => setModal("image")}>
            From image
          </button>
          <button type="button" className="btn" onClick={() => setModal("base16")}>
            Base16
          </button>
          <button type="button" className="btn" onClick={() => setModal("colors")}>
            Paste colors.toml
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="rail-title" style={{ marginBottom: 7 }}>Presets</div>
          <div className="preset-grid">
            {SEED_PRESETS.map((preset) => {
              const derived = paletteFromSeed(preset);
              return (
                <button
                  type="button"
                  key={preset.label}
                  className="preset"
                  onClick={() => onReplacePalette(derived, `load the ${preset.label} preset`)}
                >
                  <span className="preset-strip">
                    {[derived.background, derived.foreground, derived.accent, derived.red, derived.green, derived.blue, derived.magenta].map(
                      (color, index) => (
                        <span key={index} style={{ background: color }} />
                      ),
                    )}
                  </span>
                  <span style={{ fontSize: 11.5, display: "flex", justifyContent: "space-between" }}>
                    {preset.label}
                    <span className="tiny">{preset.mode}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {GROUPS.map((group) => (
        <div className="card" key={group.id}>
          <div className="card-head">
            <div>
              <div className="card-title">{group.title}</div>
              <div className="card-sub">{group.sub}</div>
            </div>
          </div>
          <div className="grid colors">
            {PALETTE_FIELDS.filter((field) => field.group === group.id).map((field) => (
              <ColorField
                key={field.key}
                field={field}
                value={palette[field.key]}
                background={palette.background}
                onChange={(value, coalesce) => setColor(field.key, value, coalesce)}
                onAuto={() => {
                  const derived = paletteFromSeed(seed);
                  setColor(field.key, derived[field.key]);
                }}
              />
            ))}
            {group.id === "accent" ? (
              <ColorField
                field={{
                  key: "icon_mark" as PaletteKey,
                  label: "Icon mark",
                  group: "accent",
                  contrast: 3,
                  hint: "The color Omarchy tints app icons with; defaults to the accent.",
                }}
                value={palette.icon_mark ?? palette.accent}
                background={palette.background}
                onChange={(value, coalesce) =>
                  onChange(
                    (current) => ({ ...current, palette: { ...current.palette, icon_mark: value } }),
                    "edit icon mark",
                    coalesce,
                  )
                }
                onAuto={() =>
                  onChange(
                    (current) => ({ ...current, palette: { ...current.palette, icon_mark: current.palette.accent } }),
                    "match icon mark to accent",
                  )
                }
              />
            ) : null}
          </div>
        </div>
      ))}

      {modal === "image" ? (
        <ImageImport
          onClose={() => setModal(null)}
          onApply={(next, label) => {
            onReplacePalette(next, label);
            setModal(null);
          }}
          onToast={onToast}
        />
      ) : null}
      {modal === "base16" ? (
        <Base16Import
          onClose={() => setModal(null)}
          onApply={(next, label) => {
            onReplacePalette(next, label);
            setModal(null);
          }}
          onToast={onToast}
        />
      ) : null}
      {modal === "colors" ? (
        <ColorsTomlImport
          onClose={() => setModal(null)}
          onApply={(next, label) => {
            onReplacePalette(next, label);
            setModal(null);
          }}
          onToast={onToast}
        />
      ) : null}
    </>
  );
}

function SeedColor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string, coalesce?: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="row">
        <span className="swatch" style={{ background: value }}>
          <input
            type="color"
            value={value}
            aria-label={`${label} color`}
            onChange={(event) => onChange(event.target.value, `seed-${label}`)}
          />
        </span>
        <input
          className="input mono"
          value={draft ?? value}
          spellCheck={false}
          style={{ padding: "5px 8px" }}
          onChange={(event) => {
            setDraft(event.target.value);
            const normalized = normalizeHex(event.target.value);
            if (normalized) onChange(normalized);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter") (event.target as HTMLInputElement).blur();
          }}
        />
      </div>
    </div>
  );
}

function ImageImport({
  onClose,
  onApply,
  onToast,
}: {
  onClose: () => void;
  onApply: (palette: Palette, label: string) => void;
  onToast: (message: string, kind?: "ok" | "error") => void;
}) {
  const [busy, setBusy] = useState(false);
  const [clusters, setClusters] = useState<{ hex: string; share: number }[] | null>(null);
  const [seed, setSeed] = useState<{ mode: Mode; background: string; foreground: string; accent: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const read = async (file: File) => {
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new ImportError("This browser could not read the image.");
      context.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const data = context.getImageData(0, 0, width, height).data;
      const extracted = extractPaletteFromPixels(data, width, height);
      setClusters(extracted.clusters);
      setSeed(extracted.seed);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not read that image.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Import a palette from an image"
      subtitle="The dominant field becomes the background, the most readable color the text, and the strongest saturated color the accent."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!seed}
            onClick={() => seed && onApply(paletteFromSeed(seed), "import a palette from an image")}
          >
            Use this palette
          </button>
        </>
      }
    >
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void read(file);
          event.target.value = "";
        }}
      />
      <div className="dropzone" style={{ cursor: "pointer" }} onClick={() => input.current?.click()}>
        {busy ? "Reading colors…" : "Choose an image, or drop one here"}
      </div>
      {clusters ? (
        <div style={{ marginTop: 14 }}>
          <div className="row wrap">
            {clusters.map((cluster) => (
              <span
                key={cluster.hex}
                title={`${cluster.hex} · ${Math.round(cluster.share * 100)}%`}
                style={{ width: 38, height: 38, borderRadius: 8, background: cluster.hex, border: "1px solid rgba(255,255,255,0.15)", position: "relative" }}
              >
                <span style={{ position: "absolute", bottom: -15, left: 0, right: 0, textAlign: "center", fontSize: 9, color: "#8b929e" }}>
                  {Math.round(cluster.share * 100)}%
                </span>
              </span>
            ))}
          </div>
          <div className="row wrap" style={{ marginTop: 22 }}>
            {seed
              ? ([
                  ["background", seed.background],
                  ["foreground", seed.foreground],
                  ["accent", seed.accent],
                ] as const).map(([name, color]) => (
                  <span key={name} className="row" style={{ gap: 5 }}>
                    <span style={{ width: 14, height: 14, borderRadius: 4, background: color }} />
                    <span className="tiny">{name}</span>
                  </span>
                ))
              : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function Base16Import({
  onClose,
  onApply,
  onToast,
}: {
  onClose: () => void;
  onApply: (palette: Palette, label: string) => void;
  onToast: (message: string, kind?: "ok" | "error") => void;
}) {
  const [text, setText] = useState("");
  const apply = () => {
    try {
      const scheme = parseBase16(text);
      onApply(paletteFromBase16(scheme), `import the ${scheme.name} base16 scheme`);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not read that scheme.", "error");
    }
  };
  return (
    <Modal
      title="Import a base16 scheme"
      subtitle="Paste a base16 JSON or YAML file, or sixteen hex colors, one per line."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={apply} disabled={!text.trim()}>
            Import
          </button>
        </>
      }
    >
      <textarea
        className="textarea"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={`scheme: "Tokyo Night"\nbase00: "1a1b26"\nbase01: "16161e"\n…\nbase0F: "9d7cd8"`}
        spellCheck={false}
        style={{ minHeight: 220 }}
      />
    </Modal>
  );
}

function ColorsTomlImport({
  onClose,
  onApply,
  onToast,
}: {
  onClose: () => void;
  onApply: (palette: Palette, label: string) => void;
  onToast: (message: string, kind?: "ok" | "error") => void;
}) {
  const [text, setText] = useState("");
  const apply = () => {
    try {
      const parsed = parseToml(text) as Record<string, unknown>;
      if (parsed.mode !== "dark" && parsed.mode !== "light") {
        throw new Error('The file needs mode = "dark" or mode = "light".');
      }
      if (typeof parsed.background === "string" && !isHex(parsed.background)) {
        throw new Error("background is not a #rrggbb color.");
      }
      onApply(normalizePalette(parsed), "import a colors.toml palette");
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not read that colors.toml.", "error");
    }
  };
  return (
    <Modal
      title="Paste a colors.toml"
      subtitle="Any missing key is derived from the three seed colors, so partial files work too."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={apply} disabled={!text.trim()}>
            Import
          </button>
        </>
      }
    >
      <textarea
        className="textarea"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={'mode = "dark"\naccent = "#7aa2f7"\nbackground = "#16181d"\nforeground = "#e8e4da"\n…'}
        spellCheck={false}
        style={{ minHeight: 220 }}
      />
    </Modal>
  );
}
