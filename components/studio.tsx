"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, download, fetchState, themeFileUrl } from "@/lib/client-api";
import type { ApplyResponse, BackupEntry, DraftEntry } from "@/lib/client-types";
import { paletteFromSeed } from "@/lib/palette-ops";
import { createProject, displayNameFor } from "@/lib/project";
import { randomizeTheme } from "@/lib/randomize";
import type { Mode, OmarchyInfo, Project, ThemeSummary, ValidationReport } from "@/lib/types";
import { AppsPanel } from "./apps-panel";
import { Inspector } from "./inspector";
import { BackupsModal, ImportModal, ManageModal, NewThemeModal, OpenThemeModal, PngModal, RandomizeModal } from "./modals";
import { PalettePanel } from "./palette-panel";
import { PreviewPanel, type PreviewView } from "./preview-panel";
import { Rail } from "./rail";
import { StylePanel } from "./style-panel";
import { useProjectHistory } from "./use-project-history";
import { WallpapersPanel } from "./wallpapers-panel";

type Tab = "palette" | "style" | "apps" | "wallpapers";

interface Toast {
  id: number;
  message: string;
  kind: "ok" | "error" | "info";
}

export default function Studio() {
  const initialProject = useMemo(() => createProject("my-theme"), []);
  const { project, update, undo, redo, reset, canUndo, canRedo, undoLabel, redoLabel } =
    useProjectHistory(initialProject);

  const [info, setInfo] = useState<OmarchyInfo | null>(null);
  const [drafts, setDrafts] = useState<DraftEntry[]>([]);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [backgrounds, setBackgrounds] = useState<string[]>([]);
  const [selectedWallpaper, setSelectedWallpaper] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("palette");
  const [view, setView] = useState<PreviewView>("desktop");
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [validating, setValidating] = useState(false);
  const [dirty, setDirty] = useState(true);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<ApplyResponse | null>(null);
  const [rendering, setRendering] = useState(false);
  const [png, setPng] = useState<string | null>(null);
  const [includeWallpapers, setIncludeWallpapers] = useState(true);
  const [zshInstalled, setZshInstalled] = useState(false);
  const [starshipInstalled, setStarshipInstalled] = useState(false);
  const [checkingTools, setCheckingTools] = useState(false);

  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [openTheme, setOpenTheme] = useState<ThemeSummary | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showBackups, setShowBackups] = useState(false);
  const [showPng, setShowPng] = useState(false);
  const [showRandomize, setShowRandomize] = useState(false);

  const toastSeq = useRef(0);
  const validationSeq = useRef(0);

  const toast = useCallback((message: string, kind: "ok" | "error" | "info" = "info") => {
    const id = ++toastSeq.current;
    setToasts((list) => [...list.slice(-3), { id, message, kind }]);
    window.setTimeout(
      () => setToasts((list) => list.filter((entry) => entry.id !== id)),
      kind === "error" ? 8000 : 4500,
    );
  }, []);

  const refreshState = useCallback(async (): Promise<void> => {
    try {
      const state = await fetchState();
      setInfo(state.info);
      setDrafts(state.drafts);
      setBackups(state.backups);
    } catch {
      /* the next action will surface the error */
    }
  }, []);

  const refreshBackgrounds = useCallback(async (name: string): Promise<void> => {
    try {
      const response = await api.readTheme(name);
      if (response.ok && response.backgrounds) setBackgrounds(response.backgrounds);
    } catch {
      /* a theme without colors.toml has no wallpapers to list */
    }
  }, []);

  const loadTheme = useCallback(
    async (name: string): Promise<boolean> => {
      try {
        const result = await api.readTheme(name);
        if (!result.ok || !result.project) {
          toast(result.error ?? `Could not open "${name}".`, "error");
          return false;
        }
        reset(result.project);
        setDirty(false);
        setReport(null);
        setBackgrounds(result.backgrounds ?? []);
        setSelectedWallpaper(null);
        setTab("palette");
        setView("desktop");
        return true;
      } catch (error) {
        toast(error instanceof Error ? error.message : `Could not open "${name}".`, "error");
        return false;
      }
    },
    [reset, toast],
  );

  /* Load a draft, or a copy of the active theme, on first paint. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let opened = false;
      try {
        const state = await fetchState();
        if (cancelled) return;
        setInfo(state.info);
        setDrafts(state.drafts);
        setBackups(state.backups);

        const latest = state.drafts[0];
        if (latest) {
          try {
            const draft = await api.readDraft(latest.name);
            if (!cancelled && draft.ok && draft.project) {
              reset(draft.project);
              setDirty(true);
              if (state.info.themes.some((theme) => theme.source === "user" && theme.name === draft.project.name)) {
                await refreshBackgrounds(draft.project.name);
              }
              opened = true;
            }
          } catch {
            /* fall through to the active theme */
          }
        }

        if (!opened && !cancelled) {
          const theme = state.info.themes.find((candidate) => candidate.name === state.info.currentTheme);
          if (theme?.hasColorsToml) {
            try {
              const read = await api.readTheme(theme.name);
              if (!cancelled && read.ok && read.project) {
                const name = uniqueSlug("my-theme", state.info.themes.map((candidate) => candidate.name));
                reset({ ...read.project, name, displayName: displayNameFor(name) });
                setDirty(true);
              }
            } catch {
              /* keep the blank starter */
            }
          }
        }

        if (!cancelled && !state.info.capabilities.omarchyThemeSet) {
          toast(
            "omarchy-theme-set was not found on PATH. You can still design, validate and export themes.",
            "error",
          );
        }
        
        // Check for zsh and starship
        try {
          const tools = await api.checkTools();
          setZshInstalled(tools.zsh);
          setStarshipInstalled(tools.starship);
        } catch {
          /* ignore */
        }
      } catch (error) {
        if (!cancelled) {
          toast(error instanceof Error ? error.message : "Could not read Omarchy.", "error");
        }
      } finally {
        if (!cancelled) {
          setReady(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once: the helpers only touch stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Validate on the server, briefly after the last edit. */
  useEffect(() => {
    if (!ready) return;
    const seq = ++validationSeq.current;
    setValidating(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.validate(project);
        if (seq !== validationSeq.current) return;
        if (result.ok) setReport(result.report);
        else toast(result.error ?? "Validation failed.", "error");
      } catch (error) {
        if (seq === validationSeq.current) {
          toast(error instanceof Error ? error.message : "Validation failed.", "error");
        }
      } finally {
        if (seq === validationSeq.current) setValidating(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [project, ready, toast]);

  /* Keep a draft in ~/.config/omarchy/theme-maker/drafts so a reload never loses work. */
  useEffect(() => {
    if (!ready || !project.name) return;
    const timer = window.setTimeout(() => {
      void api
        .saveDraft(project)
        .then((result) => {
          if (!result.ok) return;
          setDrafts((current) => [
            { name: project.name, savedAt: new Date().toISOString() },
            ...current.filter((draft) => draft.name !== project.name),
          ]);
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [project, ready]);

  useEffect(() => {
    document.title = `${project.displayName} · Omarchy Theme Maker`;
  }, [project.displayName]);

  const change = useCallback(
    (updater: (current: Project) => Project, label: string, coalesce?: string) => {
      update(updater, label, coalesce);
      setDirty(true);
    },
    [update],
  );

  const replacePalette = useCallback(
    (palette: Project["palette"], label: string) => {
      update((current) => ({ ...current, palette }), label);
      setDirty(true);
    },
    [update],
  );

  const saved = Boolean(info?.themes.some((theme) => theme.source === "user" && theme.name === project.name));
  const userTheme = saved;
  const current = info?.currentTheme === project.name;

  const save = useCallback(
    async (options: { silent?: boolean; skipPreview?: boolean } = {}): Promise<boolean> => {
      if (saving) return false;
      setSaving(true);
      try {
        const result = await api.save(project, {
          skipPreview: options.skipPreview === true,
        });
        if (!result.ok) {
          if (result.report) {
            setReport(result.report);
            const firstError = result.report.issues.find((issue) => issue.severity === "error");
            if (firstError) setTab(tabForIssue(firstError.file));
          }
          toast(result.error ?? "Fix the errors in Theme health before saving.", "error");
          return false;
        }
        setReport(result.report);
        setDirty(false);
        await refreshState();
        await refreshBackgrounds(project.name);
        if (!options.silent) {
          toast(`Saved to ~/.config/omarchy/themes/${project.name}.`, "ok");
        }
        return true;
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not save the theme.", "error");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [project, refreshBackgrounds, refreshState, saving, toast],
  );

  const apply = useCallback(async () => {
    if (applying || saving) return;
    const ok = await save({ silent: true });
    if (!ok) return;
    setApplying(true);
    try {
      const result = await api.apply(project.name);
      setApplyResult(result);
      if (result.ok) {
        toast(`${project.displayName} is now the desktop theme.`, "ok");
      } else {
        const detail = (result.stderr || result.stdout || "").trim().split("\n").slice(-2).join(" ");
        toast(result.error ?? `omarchy-theme-set exited ${result.exitCode}. ${detail}`, "error");
      }
      await refreshState();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not apply the theme.", "error");
    } finally {
      setApplying(false);
    }
  }, [applying, project.displayName, project.name, refreshState, save, saving, toast]);

  const revert = useCallback(async () => {
    if (applying) return;
    setApplying(true);
    try {
      const result = await api.revert();
      setApplyResult(result);
      if (result.ok) toast(`Went back to ${result.theme}.`, "ok");
      else toast(result.error ?? "Could not revert.", "error");
      await refreshState();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not revert.", "error");
    } finally {
      setApplying(false);
    }
  }, [applying, refreshState, toast]);

  const randomize = useCallback(() => {
    if (saving || applying) return;
    setShowRandomize(true);
  }, [saving, applying]);

  const doRandomize = useCallback(
    (options: {
      palette: boolean;
      terminal: boolean;
      shell: boolean;
      hyprland: boolean;
      zsh: boolean;
      starship: boolean;
      files: boolean;
      neovim: boolean;
    }) => {
      try {
        const seed = Date.now() + Math.floor(Math.random() * 10000);
        const randomized = randomizeTheme(project, { seed, ...options, vscode: false });
        reset(randomized);
        setDirty(true);
        setBackgrounds([]);
        setSelectedWallpaper(null);
        setTab("palette");
        setView("desktop");
        toast(`Randomized theme: ${randomized.displayName}`, "ok");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not randomize theme.", "error");
      }
    },
    [project, reset, toast]
  );

  const renderPng = useCallback(async () => {
    setRendering(true);
    try {
      const result = await api.preview(project);
      if (result.ok && result.png) {
        setPng(result.png);
        setView("png");
        toast("Rendered preview.png from the current palette.", "ok");
      } else {
        toast(
          result.error ??
            "No renderer found. Install librsvg (rsvg-convert) or ImageMagick to make preview.png.",
          "error",
        );
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not render the preview.", "error");
    } finally {
      setRendering(false);
    }
  }, [project, toast]);

  const doExport = useCallback(async () => {
    try {
      const result = await api.exportZip(project, includeWallpapers);
      if (!result.ok) throw new Error(result.error ?? "Export failed.");
      download(result.filename, result.zip);
      toast(`Exported ${result.filename}.`, "ok");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not export the theme.", "error");
    }
  }, [includeWallpapers, project, toast]);

  const doImport = useCallback(
    async (dataBase64: string, name?: string) => {
      try {
        const result = await api.importZip(dataBase64, name);
        if (!result.ok) {
          toast(result.error ?? "The archive could not be imported.", "error");
          return;
        }
        setShowImport(false);
        await refreshState();
        const opened = await loadTheme(result.name);
        toast(
          `Imported ${result.files} files into ${result.name}${result.backup ? ", previous copy backed up" : ""}.`,
          "ok",
        );
        if (!opened) setTab("palette");
      } catch (error) {
        toast(error instanceof Error ? error.message : "The archive could not be imported.", "error");
      }
    },
    [loadTheme, refreshState, toast],
  );

  const checkZshStarship = useCallback(async () => {
    setCheckingTools(true);
    try {
      const result = await api.checkTools();
      if (result.ok) {
        setZshInstalled(result.zsh);
        setStarshipInstalled(result.starship);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not check tools.", "error");
    } finally {
      setCheckingTools(false);
    }
  }, [toast]);

  const installZsh = useCallback(async () => {
    try {
      const result = await api.installTool("zsh");
      if (result.ok) {
        setZshInstalled(true);
        toast("Zsh and plugins installed successfully.", "ok");
      } else {
        toast(result.error ?? "Failed to install zsh.", "error");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not install zsh.", "error");
    }
  }, [toast]);

  const installStarship = useCallback(async () => {
    try {
      const result = await api.installTool("starship");
      if (result.ok) {
        setStarshipInstalled(true);
        toast("Starship installed successfully.", "ok");
      } else {
        toast(result.error ?? "Failed to install starship.", "error");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not install starship.", "error");
    }
  }, [toast]);

  const setupZshIntegration = useCallback(async () => {
    try {
      const result = await api.setupIntegration("zsh");
      if (result.ok) {
        toast("Zsh theme integration configured. Restart your shell to apply.", "ok");
      } else {
        toast(result.error ?? "Failed to configure zsh integration.", "error");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not configure zsh integration.", "error");
    }
  }, [toast]);

  const setupStarshipIntegration = useCallback(async () => {
    try {
      const result = await api.setupIntegration("starship");
      if (result.ok) {
        toast("Starship theme integration configured. Restart your shell to apply.", "ok");
      } else {
        toast(result.error ?? "Failed to configure starship integration.", "error");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not configure starship integration.", "error");
    }
  }, [toast]);

  const installTemplates = useCallback(async () => {
    try {
      const result = await api.installTemplates();
      if (result.ok) {
        toast("Zsh and Starship templates installed. They'll be applied on next theme change.", "ok");
      } else {
        toast(result.error ?? "Failed to install templates.", "error");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not install templates.", "error");
    }
  }, [toast]);

  const rename = useCallback(
    async (to: string) => {
      try {
        const result = await api.rename(project.name, to);
        if (!result.ok) {
          toast(result.error ?? "Could not rename the theme.", "error");
          return;
        }
        await refreshState();
        reset({ ...project, name: to, displayName: displayNameFor(to) });
        setDirty(false);
        setShowManage(false);
        toast(`Renamed to ${to}.`, "ok");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not rename the theme.", "error");
      }
    },
    [project, refreshState, reset, toast],
  );

  const duplicate = useCallback(
    async (to: string) => {
      try {
        const result = await api.duplicate(project.name, to);
        if (!result.ok) {
          toast(result.error ?? "Could not duplicate the theme.", "error");
          return;
        }
        setShowManage(false);
        setOpenTheme(null);
        await refreshState();
        await loadTheme(to);
        toast(`Duplicated to ${to}.`, "ok");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not duplicate the theme.", "error");
      }
    },
    [loadTheme, project.name, refreshState, toast],
  );

  const remove = useCallback(async () => {
    try {
      const result = await api.remove(project.name);
      if (!result.ok) {
        toast(result.error ?? "Could not delete the theme.", "error");
        return;
      }
      setShowManage(false);
      await refreshState();
      const taken = (info?.themes ?? []).map((theme) => theme.name);
      reset(createProject(uniqueSlug("my-theme", taken), project.palette.mode, project.palette));
      setDirty(true);
      setBackgrounds([]);
      setSelectedWallpaper(null);
      toast(`Deleted ${project.name}. A backup was kept.`, "ok");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not delete the theme.", "error");
    }
  }, [info?.themes, project.name, project.palette, refreshState, reset, toast]);

  const restore = useCallback(
    async (backup: string) => {
      try {
        const result = await api.restoreBackup(backup);
        if (!result.ok) {
          toast(result.error ?? "Could not restore that backup.", "error");
          return;
        }
        await refreshState();
        if (result.theme === project.name) await loadTheme(project.name);
        toast(`Restored ${result.theme}.`, "ok");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not restore that backup.", "error");
      }
    },
    [loadTheme, project.name, refreshState, toast],
  );

  const ensureSaved = useCallback(async (): Promise<string | null> => {
    const exists = info?.themes.some((theme) => theme.source === "user" && theme.name === project.name);
    if (exists && !dirty) return project.name;
    const ok = await save({ silent: true });
    return ok ? project.name : null;
  }, [dirty, info?.themes, project.name, save]);

  const createNew = useCallback(
    (name: string, seed: { mode: Mode; background: string; foreground: string; accent: string }, label: string) => {
      const taken = (info?.themes ?? []).map((theme) => theme.name);
      const chosen = uniqueSlug(name, taken);
      reset(createProject(chosen, seed.mode, paletteFromSeed(seed)));
      setDirty(true);
      setBackgrounds([]);
      setSelectedWallpaper(null);
      setTab("palette");
      setNewOpen(false);
      toast(`Started ${displayNameFor(chosen)} from the ${label} seed.`, "ok");
    },
    [info?.themes, reset, toast],
  );

  const openDraft = useCallback(
    async (name: string) => {
      try {
        const draft = await api.readDraft(name);
        if (!draft.ok || !draft.project) {
          toast(draft.error ?? "That draft could not be read.", "error");
          return;
        }
        reset(draft.project);
        setDirty(true);
        setSelectedWallpaper(null);
        await refreshBackgrounds(draft.project.name);
        toast(`Opened the ${name} draft.`, "ok");
      } catch (error) {
        toast(error instanceof Error ? error.message : "That draft could not be read.", "error");
      }
    },
    [refreshBackgrounds, reset, toast],
  );

  const openThemeSummary = useCallback(
    (name: string) => {
      const theme = info?.themes.find((candidate) => candidate.name === name);
      if (!theme) {
        toast(`"${name}" is not installed.`, "error");
        return;
      }
      setOpenTheme(theme);
    },
    [info?.themes, toast],
  );

  const openBackups = useCallback(() => {
    setShowBackups(true);
    void api.backups().then((result) => {
      if (result.ok) setBackups(result.backups);
    });
  }, []);

  /* Keyboard: save, undo, redo. Sliders and text fields keep their own undo. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (!meta) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
        return;
      }
      if (typing) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [redo, save, undo]);

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "#8b929e",
          fontFamily: "var(--font-ui)",
          gap: 10,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div className="brand-mark" style={{ margin: "0 auto 12px", width: 40, height: 40, borderRadius: 12, fontSize: 18 }}>
            ◧
          </div>
          Reading Omarchy…
        </div>
      </div>
    );
  }

  const wallpaperUrl =
    selectedWallpaper && saved ? themeFileUrl(project.name, `backgrounds/${selectedWallpaper}`) : null;
  const enabledOverrides = Object.entries(project.files).filter(
    ([key, value]) => value && key !== "preview",
  ).length;

  return (
    <div className="app">
      <Rail
        info={info}
        projectName={project.name}
        drafts={drafts}
        onOpenTheme={openThemeSummary}
        onNew={() => setNewOpen(true)}
        onImport={() => setShowImport(true)}
        onOpenDraft={(name) => void openDraft(name)}
      />

      <main className="main">
        <div className="toolbar">
          <input
            className="name-input"
            value={project.displayName}
            aria-label="Theme display name"
            onChange={(event) =>
              change(
                (currentProject) => ({ ...currentProject, displayName: event.target.value }),
                "rename the theme display name",
                "display-name",
              )
            }
          />
          <span className="slug">{project.name}</span>
          {dirty ? <span className="badge warn">unsaved</span> : null}
          {current ? <span className="badge ok">active</span> : null}
          <span className="spacer" />
          <button
            type="button"
            className="btn icon"
            onClick={undo}
            disabled={!canUndo}
            title={undoLabel ? `Undo: ${undoLabel}` : "Nothing to undo"}
            aria-label={undoLabel ? `Undo: ${undoLabel}` : "Nothing to undo"}
          >
            ↶
          </button>
          <button
            type="button"
            className="btn icon"
            onClick={redo}
            disabled={!canRedo}
            title={redoLabel ? `Redo: ${redoLabel}` : "Nothing to redo"}
            aria-label={redoLabel ? `Redo: ${redoLabel}` : "Nothing to redo"}
          >
            ↷
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={randomize}
            disabled={saving || applying}
            title="Randomize the entire theme (palette, terminal, shell, Hyprland, Zsh, Starship)"
            style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--accent-2) 88%, white 4%), var(--accent-2))", borderColor: "color-mix(in srgb, var(--accent-2) 70%, black)", color: "#0a0b0d", fontWeight: 700 }}
          >
            🎲 Randomize
          </button>
          <button type="button" className="btn ghost" onClick={() => setShowManage(true)}>
            Manage
          </button>
          <button type="button" className="btn" onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn primary" onClick={() => void apply()} disabled={applying || saving}>
            {applying ? "Applying…" : "Apply"}
          </button>
        </div>

        <div className="content">
          <PreviewPanel
            project={project}
            view={view}
            onView={setView}
            wallpaperUrl={wallpaperUrl}
            pngUrl={png}
            onRenderPng={() => void renderPng()}
            rendering={rendering}
          />

          <div className="tabs-line">
            {(
              [
                { value: "palette", label: "Palette" },
                { value: "style", label: "Style" },
                { value: "apps", label: `Apps & files${enabledOverrides ? ` · ${enabledOverrides}` : ""}` },
                { value: "wallpapers", label: `Wallpapers${backgrounds.length ? ` · ${backgrounds.length}` : ""}` },
              ] as const
            ).map((entry) => (
              <button
                key={entry.value}
                type="button"
                className={tab === entry.value ? "active" : ""}
                onClick={() => setTab(entry.value)}
              >
                {entry.label}
              </button>
            ))}
          </div>

          {tab === "palette" ? (
            <PalettePanel
              project={project}
              onChange={change}
              onReplacePalette={replacePalette}
              onToast={toast}
            />
          ) : null}
          {tab === "style" ? (
            <StylePanel
              project={project}
              fonts={info?.fonts ?? null}
              onChange={change}
              zshInstalled={zshInstalled}
              starshipInstalled={starshipInstalled}
              onInstallZsh={installZsh}
              onInstallStarship={installStarship}
              onSetupZsh={setupZshIntegration}
              onSetupStarship={setupStarshipIntegration}
              onInstallTemplates={installTemplates}
              checkingTools={checkingTools}
            />
          ) : null}
          {tab === "apps" ? <AppsPanel project={project} info={info} onChange={change} /> : null}
          {tab === "wallpapers" ? (
            <WallpapersPanel
              project={project}
              saved={saved}
              backgrounds={backgrounds}
              selected={selectedWallpaper}
              onSelect={setSelectedWallpaper}
              onBackgrounds={setBackgrounds}
              onEnsureSaved={ensureSaved}
              onToast={toast}
            />
          ) : null}

          <div className="sticky-actions">
            <span className="hint" style={{ marginRight: "auto", alignSelf: "center" }}>
              {validating
                ? "Checking the generated files…"
                : report
                  ? report.ok
                    ? "Every generated file parses and the palette clears the contrast checks."
                    : `${report.issues.filter((issue) => issue.severity === "error").length} errors to fix before this can be saved.`
                  : "Editing a theme."}
            </span>
            <button type="button" className="btn" onClick={() => void renderPng()} disabled={rendering}>
              Render preview
            </button>
            <button type="button" className="btn" onClick={() => void doExport()}>
              Export zip
            </button>
            <button type="button" className="btn primary" onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save theme"}
            </button>
          </div>
        </div>
      </main>

      <aside className="inspector">
        <Inspector
          project={project}
          info={info}
          report={report}
          validating={validating}
          saved={saved}
          userTheme={userTheme}
          dirty={dirty}
          saving={saving}
          applying={applying}
          applyResult={applyResult}
          backups={backups}
          includeWallpapers={includeWallpapers}
          onIncludeWallpapers={setIncludeWallpapers}
          onChange={change}
          onSave={() => void save()}
          onApply={() => void apply()}
          onRevert={() => void revert()}
          onRenderPng={() => {
            void renderPng();
            setShowPng(false);
          }}
          onExport={() => void doExport()}
          onRestoreBackup={(backup) => void restore(backup)}
          onSelectIssue={(file) => setTab(tabForIssue(file))}
          onOpenBackups={openBackups}
        />
      </aside>

      {newOpen ? (
        <NewThemeModal
          taken={(info?.themes ?? []).map((theme) => theme.name)}
          onClose={() => setNewOpen(false)}
          onCreate={createNew}
        />
      ) : null}

      {openTheme ? (
        <OpenThemeModal
          theme={openTheme}
          current={openTheme.name === info?.currentTheme}
          taken={(info?.themes ?? []).map((theme) => theme.name)}
          onClose={() => setOpenTheme(null)}
          onOpen={() => {
            const name = openTheme.name;
            setOpenTheme(null);
            void loadTheme(name);
          }}
          onDuplicate={(name) => {
            setOpenTheme(null);
            void duplicateFrom(openTheme.name, name);
          }}
        />
      ) : null}

      {showImport ? (
        <ImportModal onClose={() => setShowImport(false)} onImport={doImport} />
      ) : null}

      {showManage ? (
        <ManageModal
          project={project}
          saved={saved}
          userTheme={userTheme}
          busy={saving || applying}
          onClose={() => setShowManage(false)}
          onRename={(name) => void rename(name)}
          onDuplicate={(name) => void duplicate(name)}
          onDelete={() => void remove()}
        />
      ) : null}

      {showBackups ? (
        <BackupsModal
          backups={backups}
          onClose={() => setShowBackups(false)}
          onRestore={(backup) => {
            setShowBackups(false);
            void restore(backup);
          }}
        />
      ) : null}

      {showPng && png ? <PngModal png={png} name={project.name} onClose={() => setShowPng(false)} /> : null}

      {showRandomize ? (
        <RandomizeModal
          project={project}
          onClose={() => setShowRandomize(false)}
          onRandomize={doRandomize}
        />
      ) : null}

      <div className="toasts">
        {toasts.map((entry) => (
          <div key={entry.id} className={`toast ${entry.kind === "info" ? "" : entry.kind}`}>
            {entry.message}
          </div>
        ))}
      </div>
    </div>
  );

  async function duplicateFrom(from: string, to: string) {
    try {
      const result = await api.duplicate(from, to);
      if (!result.ok) {
        toast(result.error ?? "Could not duplicate the theme.", "error");
        return;
      }
      await refreshState();
      await loadTheme(to);
      toast(`Duplicated to ${to}.`, "ok");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not duplicate the theme.", "error");
    }
  }
}

function uniqueSlug(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  for (let index = 2; index < 999; index++) {
    const candidate = `${base}-${index}`;
    if (!taken.includes(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

function tabForIssue(file?: string): Tab {
  if (!file) return "palette";
  if (file === "colors.toml") return "palette";
  if (
    ["shell.toml", "shell.lock.toml", "hyprland.lua", "alacritty.toml", "kitty.conf", "ghostty.conf", "foot.ini"].includes(
      file,
    )
  ) {
    return "style";
  }
  return "apps";
}
