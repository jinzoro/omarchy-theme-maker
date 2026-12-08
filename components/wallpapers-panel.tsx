"use client";

import { useRef, useState } from "react";
import { api, fileToBase64, themeFileUrl } from "@/lib/client-api";
import type { Project } from "@/lib/types";

const VIDEO = /\.(mp4|webm|mkv|mov|m4v)$/i;

export function WallpapersPanel({
  project,
  saved,
  backgrounds,
  selected,
  onSelect,
  onBackgrounds,
  onEnsureSaved,
  onToast,
}: {
  project: Project;
  saved: boolean;
  backgrounds: string[];
  selected: string | null;
  onSelect: (file: string | null) => void;
  onBackgrounds: (files: string[]) => void;
  onEnsureSaved: () => Promise<string | null>;
  onToast: (message: string, kind?: "ok" | "error") => void;
}) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const editable = saved;

  const refresh = async (): Promise<void> => {
    const response = await api.readTheme(project.name);
    if (response.ok) onBackgrounds(response.backgrounds);
  };

  const upload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setBusy(true);
    try {
      const name = saved ? project.name : await onEnsureSaved();
      if (!name) return;
      for (const file of files) {
        const dataBase64 = await fileToBase64(file);
        const result = await api.addWallpaper(name, file.name, dataBase64);
        if (!result.ok) throw new Error(result.error ?? `Could not add ${file.name}.`);
      }
      await refresh();
      onToast(`${files.length === 1 ? files[0].name : `${files.length} wallpapers`} added.`, "ok");
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not add that wallpaper.", "error");
    } finally {
      setBusy(false);
    }
  };

  const move = async (file: string, direction: -1 | 1) => {
    const index = backgrounds.indexOf(file);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= backgrounds.length) return;
    const next = [...backgrounds];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    try {
      const result = await api.reorderWallpapers(project.name, next);
      if (!result.ok) throw new Error(result.error ?? "Could not reorder.");
      onBackgrounds(result.backgrounds);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not reorder the wallpapers.", "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (file: string) => {
    if (!window.confirm(`Remove ${file}? A copy is kept in ~/.config/omarchy/theme-backups.`)) return;
    setBusy(true);
    try {
      const result = await api.removeWallpaper(project.name, file);
      if (!result.ok) throw new Error(result.error ?? "Could not remove it.");
      if (selected === file) onSelect(null);
      await refresh();
      onToast(`${file} removed.`, "ok");
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not remove that wallpaper.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Wallpapers</div>
          <div className="card-sub">
            Stored in <span className="mono">backgrounds/</span> and numbered in order. Omarchy uses
            the first, and cycles through the rest when you ask it to. JPEG, PNG, WebP, GIF, BMP and
            MP4/WebM loops work.
          </div>
        </div>
        <div className="card-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Working…" : "Add wallpapers"}
          </button>
        </div>
      </div>

      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,video/mp4,video/webm,video/quicktime"
        style={{ display: "none" }}
        onChange={(event) => {
          if (event.target.files) void upload(event.target.files);
          event.target.value = "";
        }}
      />

      <div
        className={`dropzone${over ? " over" : ""}`}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (event.dataTransfer.files) void upload(event.dataTransfer.files);
        }}
        style={{ cursor: "pointer" }}
      >
        {saved
          ? "Drop images or video loops here, or click to choose. They are added to the saved theme."
          : "Adding a wallpaper saves the theme first, then copies the file in."}
      </div>

      {backgrounds.length ? (
        <>
          <div className="row" style={{ margin: "16px 0 8px" }}>
            <span className="hint" style={{ flex: 1 }}>
              The live preview uses the wallpaper you pick here. The first file is what Omarchy shows
              by default.
            </span>
            {selected ? (
              <button type="button" className="btn small ghost" onClick={() => onSelect(null)}>
                Clear preview
              </button>
            ) : null}
          </div>
          {!editable ? (
            <div className="hint" style={{ marginBottom: 8 }}>
              These wallpapers belong to Omarchy&apos;s bundled copy. Add one to save your own copy
              first; until then the list is read-only.
            </div>
          ) : null}
          <div className="wallpapers">
            {backgrounds.map((file, index) => (
              <div className="wallpaper" key={file}>
                {VIDEO.test(file) ? (
                  <div className="wallpaper video">{file.replace(/^\d+-/, "")}</div>
                ) : (
                  <img src={themeFileUrl(project.name, `backgrounds/${file}`)} alt={file} loading="lazy" />
                )}
                <div className="wallpaper-bar">
                  <span className="wallpaper-name" title={file}>
                    {index + 1}. {file.replace(/^\d+-/, "")}
                  </span>
                  <button
                    type="button"
                    className={`btn small ${selected === file ? "primary" : "ghost"}`}
                    onClick={() => onSelect(selected === file ? null : file)}
                    title="Use this wallpaper in the live preview"
                  >
                    {selected === file ? "showing" : "preview"}
                  </button>
                  <button type="button" className="btn small ghost" disabled={!editable || busy || index === 0} onClick={() => void move(file, -1)} aria-label={`Move ${file} earlier`}>
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn small ghost"
                    disabled={!editable || busy || index === backgrounds.length - 1}
                    onClick={() => void move(file, 1)}
                    aria-label={`Move ${file} later`}
                  >
                    →
                  </button>
                  <button type="button" className="btn small danger" disabled={!editable || busy} onClick={() => void remove(file)} aria-label={`Remove ${file}`}>
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="empty" style={{ marginTop: 14 }}>
          {saved
            ? "No wallpapers yet. Omarchy draws one from the palette when a theme has none."
            : "Save the theme to add wallpapers."}
        </div>
      )}
    </div>
  );
}
