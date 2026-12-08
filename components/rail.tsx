"use client";

import { useMemo, useState } from "react";
import type { DraftEntry } from "@/lib/client-types";
import type { OmarchyInfo } from "@/lib/types";

export function Rail({
  info,
  projectName,
  drafts,
  onOpenTheme,
  onNew,
  onImport,
  onOpenDraft,
}: {
  info: OmarchyInfo | null;
  projectName: string;
  drafts: DraftEntry[];
  onOpenTheme: (name: string, source: "user" | "stock") => void;
  onNew: () => void;
  onImport: () => void;
  onOpenDraft: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const themes = useMemo(() => {
    const all = info?.themes ?? [];
    const needle = query.trim().toLowerCase();
    return all.filter(
      (theme) =>
        (!onlyMine || theme.source === "user") &&
        (!needle || theme.name.toLowerCase().includes(needle) || theme.displayName.toLowerCase().includes(needle)),
    );
  }, [info, query, onlyMine]);

  const user = themes.filter((theme) => theme.source === "user");
  const stock = themes.filter((theme) => theme.source === "stock");

  return (
    <aside className="rail">
      <div className="brand">
        <span className="brand-mark">◧</span>
        <span>
          <span className="brand-name">Theme Maker</span>
          <span className="brand-sub" style={{ display: "block" }}>
            for Omarchy {info ? `v${info.version}` : ""}
          </span>
        </span>
      </div>

      <div className="row">
        <button type="button" className="btn primary" style={{ flex: 1 }} onClick={onNew}>
          + New theme
        </button>
        <button type="button" className="btn" onClick={onImport} title="Import a theme zip">
          Import
        </button>
      </div>

      <div>
        <div className="rail-title">
          <span>Themes</span>
          <span>{(info?.themes ?? []).length}</span>
        </div>
        <input
          className="input"
          placeholder="Search themes…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          spellCheck={false}
          style={{ padding: "5px 8px", marginBottom: 6 }}
        />
        <label className="row" style={{ gap: 6, marginBottom: 6, fontSize: 11, color: "var(--muted)", cursor: "pointer" }}>
          <input type="checkbox" checked={onlyMine} onChange={(event) => setOnlyMine(event.target.checked)} />
          Only my themes
        </label>
        <div className="theme-list">
          {user.length ? <div className="rail-title" style={{ marginTop: 4 }}>Yours</div> : null}
          {user.map((theme) => (
            <ThemeRow
              key={`user-${theme.name}`}
              theme={theme}
              active={theme.name === projectName}
              current={theme.name === info?.currentTheme}
              onClick={() => onOpenTheme(theme.name, "user")}
            />
          ))}
          {stock.length ? <div className="rail-title" style={{ marginTop: 6 }}>Bundled</div> : null}
          {stock.map((theme) => (
            <ThemeRow
              key={`stock-${theme.name}`}
              theme={theme}
              active={theme.name === projectName}
              current={theme.name === info?.currentTheme}
              onClick={() => onOpenTheme(theme.name, "stock")}
            />
          ))}
          {!themes.length ? <div className="hint" style={{ padding: 6 }}>No theme matches.</div> : null}
        </div>
      </div>

      {drafts.length ? (
        <div>
          <div className="rail-title">
            <span>Drafts</span>
            <span>{drafts.length}</span>
          </div>
          <div className="theme-list" style={{ maxHeight: 140 }}>
            {drafts.slice(0, 6).map((draft) => (
              <button type="button" key={draft.name} className="theme-row" onClick={() => onOpenDraft(draft.name)}>
                <span className="theme-name">{draft.name}</span>
                <span className="theme-source">{draft.savedAt ? draft.savedAt.slice(0, 10) : "draft"}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
        <div className="tiny">
          <kbd>⌘S</kbd> save · <kbd>⌘Z</kbd> undo · <kbd>⇧⌘Z</kbd> redo
        </div>
        <div className="tiny">Local only. No accounts, no network, no telemetry.</div>
      </div>
    </aside>
  );
}

function ThemeRow({
  theme,
  active,
  current,
  onClick,
}: {
  theme: OmarchyInfo["themes"][number];
  active: boolean;
  current: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`theme-row${current || active ? " current" : ""}`} onClick={onClick} title={theme.problem ?? theme.name}>
      <span className="theme-dots">
        {theme.swatches.slice(0, 7).map((color, index) => (
          <span key={index} style={{ background: color }} />
        ))}
      </span>
      <span className="theme-name">{theme.displayName}</span>
      {current ? <span className="theme-source" style={{ color: "var(--ok)" }}>on</span> : null}
      {active && !current ? <span className="theme-source">open</span> : null}
      {theme.problem && !theme.hasColorsToml ? <span className="theme-source" style={{ color: "var(--warn)" }}>!</span> : null}
    </button>
  );
}
