"use client";

import { useMemo, useState } from "react";
import { filePreview, generateThemeFiles } from "@/lib/generate";
import type { FileToggleKey, OmarchyInfo, Project } from "@/lib/types";
import { FILE_TOGGLES } from "@/lib/types";
import { Toggle } from "./ui";

export function AppsPanel({
  project,
  info,
  onChange,
}: {
  project: Project;
  info: OmarchyInfo | null;
  onChange: (updater: (project: Project) => Project, label: string) => void;
}) {
  const files = useMemo(() => generateThemeFiles(project), [project]);
  const [selected, setSelected] = useState("colors.toml");
  const content = useMemo(() => {
    const direct = files.find((file) => file.path === selected);
    if (direct) return typeof direct.content === "string" ? direct.content : "(binary)";
    if (selected === "preview.png") return "(rendered on save; PNG)";
    return filePreview(project, keyForPath(selected)) ?? "(enable this file to see its content)";
  }, [files, project, selected]);

  const toggle = (key: FileToggleKey, enabled: boolean) => {
    onChange(
      (current) => ({ ...current, files: { ...current.files, [key]: enabled } }),
      `${enabled ? "enable" : "disable"} ${key}`,
    );
  };

  return (
    <>
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Files this theme ships</div>
            <div className="card-sub">
              <span className="mono">colors.toml</span> is always written. Everything else is an
              explicit override: when you enable it, the theme ships that file and Omarchy uses it
              instead of the one it would have rendered from the palette.
            </div>
          </div>
          <div className="card-actions">
            <span className="badge">{files.length + 1} files</span>
          </div>
        </div>
        <div className="grid two">
          {FILE_TOGGLES.map((toggleInfo) => (
            <Toggle
              key={toggleInfo.key}
              checked={project.files[toggleInfo.key]}
              onChange={(enabled) => toggle(toggleInfo.key, enabled)}
              title={toggleInfo.label}
              description={toggleInfo.description}
              meta={toggleInfo.path}
              badge={toggleInfo.recommended && toggleInfo.key !== "preview" ? <span className="badge">recommended</span> : undefined}
            />
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Surfaces Omarchy renders for you</div>
            <div className="card-sub">
              {info?.webThemeSurfaces.note ??
                "Omarchy renders every other app from colors.toml, so one palette covers them all."}
            </div>
          </div>
        </div>
        <div className="row wrap">
          {(info?.templates ?? []).map((template) => (
            <span
              key={template}
              className="badge"
              title={`rendered from ${template}`}
              style={{ textTransform: "none", letterSpacing: 0, fontFamily: "var(--font-mono)" }}
            >
              {template.replace(/\.tpl$/, "")}
            </span>
          ))}
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          These cover Alacritty, foot, Ghostty, Kitty, Helix, Neovim, VS Code, Claude, Pi, Obsidian,
          t3code, Qt, Fcitx5, Gum, Hermes, btop and the Hyprland share picker. A matching file in
          this theme replaces that rendered output, which is why the overrides above are off unless
          you want to change more than color.
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Generated output</div>
            <div className="card-sub">Exactly what will be written into the theme folder.</div>
          </div>
        </div>
        <div className="file-tabs">
          {["colors.toml", ...FILE_TOGGLES.map((toggleInfo) => toggleInfo.path)].map((path) => (
            <button
              type="button"
              key={path}
              className={`btn small ${selected === path ? "primary" : "ghost"}`}
              onClick={() => setSelected(path)}
            >
              {path}
            </button>
          ))}
        </div>
        <pre className="code" style={{ marginTop: 10 }}>
          {content}
        </pre>
      </div>
    </>
  );
}

function keyForPath(path: string): string {
  return FILE_TOGGLES.find((toggleInfo) => toggleInfo.path === path)?.key ?? "";
}
