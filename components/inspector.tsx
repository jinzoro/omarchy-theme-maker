"use client";

import { useMemo, useState } from "react";
import { contrastRatio, ensureContrast, luminance } from "@/lib/color";
import type { Palette, PaletteKey } from "@/lib/palette";
import type { ApplyResponse, BackupEntry } from "@/lib/client-types";
import type { OmarchyInfo, Project, ValidationReport } from "@/lib/types";
import { IssueList, Toggle } from "./ui";

const CHECKS: { label: string; fg: PaletteKey; bg: PaletteKey; threshold: number; note: string }[] = [
  { label: "Foreground on background", fg: "foreground", bg: "background", threshold: 7, note: "body text" },
  { label: "Accent on background", fg: "accent", bg: "background", threshold: 3, note: "focus, links" },
  { label: "Dark foreground on background", fg: "dark_foreground", bg: "background", threshold: 3, note: "comments" },
  { label: "Red on background", fg: "red", bg: "background", threshold: 3, note: "errors" },
  { label: "Green on background", fg: "green", bg: "background", threshold: 3, note: "success" },
  { label: "Yellow on background", fg: "yellow", bg: "background", threshold: 3, note: "strings" },
  { label: "Blue on background", fg: "blue", bg: "background", threshold: 3, note: "functions" },
  { label: "Foreground on selection", fg: "foreground", bg: "selection", threshold: 4.5, note: "selected text" },
];

export function Inspector({
  project,
  info,
  report,
  validating,
  saved,
  userTheme,
  dirty,
  saving,
  applying,
  applyResult,
  backups,
  includeWallpapers,
  onIncludeWallpapers,
  onChange,
  onSave,
  onApply,
  onRevert,
  onRenderPng,
  onExport,
  onRestoreBackup,
  onSelectIssue,
  onOpenBackups,
}: {
  project: Project;
  info: OmarchyInfo | null;
  report: ValidationReport | null;
  validating: boolean;
  saved: boolean;
  userTheme: boolean;
  dirty: boolean;
  saving: boolean;
  applying: boolean;
  applyResult: ApplyResponse | null;
  backups: BackupEntry[];
  includeWallpapers: boolean;
  onIncludeWallpapers: (value: boolean) => void;
  onChange: (updater: (project: Project) => Project, label: string) => void;
  onSave: () => void;
  onApply: () => void;
  onRevert: () => void;
  onRenderPng: () => void;
  onExport: () => void;
  onRestoreBackup: (backup: string) => void;
  onSelectIssue: (file?: string) => void;
  onOpenBackups: () => void;
}) {
  const [showAllIssues, setShowAllIssues] = useState(false);
  const errors = report?.issues.filter((issue) => issue.severity === "error") ?? [];
  const warnings = report?.issues.filter((issue) => issue.severity === "warning") ?? [];
  const issues = showAllIssues ? [...errors, ...warnings] : [...errors, ...warnings.slice(0, 5)];

  const checks = useMemo(
    () =>
      CHECKS.map((check) => {
        const ratio = contrastRatio(project.palette[check.fg], project.palette[check.bg]);
        return { ...check, ratio, passes: ratio >= check.threshold };
      }),
    [project.palette],
  );
  const failing = checks.filter((check) => !check.passes);
  const bgLight = luminance(project.palette.background);

  const fixContrast = () => {
    onChange((current) => {
      const palette: Palette = { ...current.palette };
      for (const check of checks) {
        if (check.passes) continue;
        if (check.bg === "background") {
          (palette as Record<string, string>)[check.fg] = ensureContrast(
            palette[check.fg],
            palette.background,
            check.threshold + 0.1,
          );
        } else if (check.bg === "selection") {
          palette.selection = ensureContrast(palette.selection, palette.foreground, check.threshold + 0.1);
        }
      }
      return { ...current, palette };
    }, "fix contrast");
  };

  const modeMismatch =
    (project.palette.mode === "dark" && bgLight > 0.28) ||
    (project.palette.mode === "light" && bgLight < 0.45);

  return (
    <>
      <div>
        <h3>Theme health</h3>
        <div className="row wrap" style={{ marginBottom: 8 }}>
          <span className={`badge ${errors.length ? "error" : validating ? "warn" : "ok"}`}>
            {validating ? "checking…" : errors.length ? `${errors.length} errors` : "valid"}
          </span>
          {warnings.length ? <span className="badge warn">{warnings.length} warnings</span> : null}
          {report ? <span className="badge">{report.files.length} files</span> : null}
        </div>
        <IssueList issues={issues} onSelect={(issue) => onSelectIssue(issue.file)} />
        {errors.length + warnings.length > 5 ? (
          <button
            type="button"
            className="btn small ghost"
            style={{ marginTop: 6 }}
            onClick={() => setShowAllIssues((current) => !current)}
          >
            {showAllIssues ? "Show less" : `Show all ${errors.length + warnings.length}`}
          </button>
        ) : null}
      </div>

      <div>
        <div className="row" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0, flex: 1 }}>Contrast</h3>
          {failing.length ? (
            <button type="button" className="btn small" onClick={fixContrast}>
              Fix {failing.length}
            </button>
          ) : null}
        </div>
        <div className="summary-list">
          {checks.map((check) => (
            <div key={check.label} title={check.note}>
              <span className="row" style={{ gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: project.palette[check.fg] }} />
                <span>{check.label.split(" on ")[0]}</span>
              </span>
              <b style={{ color: check.passes ? "var(--ok)" : "var(--danger)" }}>
                {check.ratio.toFixed(1)}:1
              </b>
            </div>
          ))}
          <div>
            <span>Mode</span>
            <b style={{ color: modeMismatch ? "var(--warn)" : "var(--ok)" }}>
              {project.palette.mode} · {bgLight < 0.28 ? "dark" : bgLight > 0.6 ? "light" : "mid"} background
            </b>
          </div>
        </div>
        {modeMismatch ? (
          <div className="hint" style={{ marginTop: 6 }}>
            The background&apos;s luminance does not match the mode. Omarchy&apos;s dark-mode apps will
            look off; use the light/dark twin or pick a different background.
          </div>
        ) : null}
      </div>

      <div>
        <h3>Apply</h3>
        <div className="apply-card">
          <div className="summary-list">
            <div>
              <span>Active now</span>
              <b>{info?.currentTheme || "unknown"}</b>
            </div>
            <div>
              <span>This theme</span>
              <b>
                {project.name}
                {saved ? (dirty ? " · unsaved" : "") : " · not saved"}
              </b>
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn" style={{ flex: 1 }} disabled={saving} onClick={onSave}>
              {saving ? "Saving…" : dirty || !saved ? "Save" : "Saved"}
            </button>
            <button
              type="button"
              className="btn primary"
              style={{ flex: 1 }}
              disabled={applying || saving}
              onClick={onApply}
            >
              {applying ? "Applying…" : "Apply"}
            </button>
          </div>
          <div className="row">
            <button type="button" className="btn ghost" style={{ flex: 1 }} disabled={applying} onClick={onRevert} title="Go back to the theme that was active before the last apply">
              Revert
            </button>
            <button type="button" className="btn ghost" onClick={onOpenBackups}>
              Backups
            </button>
          </div>
          <div className="tiny">
            Apply runs <span className="mono">omarchy-theme-set {project.name}</span>. A copy of the
            theme is kept in <span className="mono">~/.config/omarchy/theme-backups</span> before every overwrite.
          </div>
          {applyResult ? (
            <div className="console" aria-live="polite">
              {`$ omarchy-theme-set ${applyResult.theme}\nexit ${applyResult.exitCode}\n${(applyResult.stdout + applyResult.stderr).trim().slice(-4000) || "(no output)"}`}
            </div>
          ) : null}
        </div>
      </div>

      <div>
        <h3>Export</h3>
        <div className="apply-card">
          <Toggle
            checked={includeWallpapers}
            onChange={onIncludeWallpapers}
            title="Include wallpapers"
            description="Bundles the backgrounds folder into the zip."
          />
          <button type="button" className="btn" onClick={onExport}>
            Download {project.name}.zip
          </button>
          <button type="button" className="btn ghost" onClick={onRenderPng}>
            Render preview.png
          </button>
          <div className="tiny">
            The zip has a top-level <span className="mono">{project.name}/</span> folder, so it installs
            with <span className="mono">omarchy theme install &lt;path-or-git-url&gt;</span> and can be
            pushed to a git host as-is.
          </div>
        </div>
      </div>

      <div>
        <h3>Where things live</h3>
        <div className="summary-list">
          <div>
            <span>Theme</span>
            <b className="mono">{info ? `${info.userThemePath}/${project.name}` : `~/.config/omarchy/themes/${project.name}`}</b>
          </div>
          <div>
            <span>Omarchy</span>
            <b className="mono">{info?.version ? `${info.omarchyPath} (v${info.version})` : "—"}</b>
          </div>
          <div>
            <span>Backups</span>
            <b className="mono">~/.config/omarchy/theme-backups</b>
          </div>
          <div>
            <span>Tools</span>
            <b>
              {info
                ? [
                    info.capabilities.rsvg || info.capabilities.magick ? "png" : null,
                    info.capabilities.luac ? "lua" : null,
                    info.capabilities.omarchyThemeSet ? "apply" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "none"
                : "—"}
            </b>
          </div>
        </div>
        {info && (!info.capabilities.rsvg && !info.capabilities.magick) ? (
          <div className="hint" style={{ marginTop: 6 }}>
            Install <span className="mono">librsvg</span> or ImageMagick to render preview.png.
          </div>
        ) : null}
      </div>

      <div>
        <div className="row" style={{ marginBottom: 6 }}>
          <h3 style={{ margin: 0, flex: 1 }}>Recent backups</h3>
          <button type="button" className="btn small ghost" onClick={onOpenBackups}>
            All
          </button>
        </div>
        {backups.length ? (
          <div className="summary-list">
            {backups.slice(0, 5).map((backup) => (
              <div key={backup.name} style={{ alignItems: "center" }}>
                <span className="mono" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {backup.name}
                </span>
                <button type="button" className="btn small ghost" onClick={() => onRestoreBackup(backup.name)}>
                  Restore
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="hint">No backups yet. One is made the first time a theme is saved over or deleted.</div>
        )}
      </div>

      <div className="tiny" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
        {userTheme ? "Editing one of your themes." : "Previewing a copy; saving writes to your themes folder."}
      </div>
    </>
  );
}
