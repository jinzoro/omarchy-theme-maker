import type {
  ApplyResponse,
  BackupsResponse,
  DraftsResponse,
  ExportResponse,
  ImportResponse,
  PreviewResponse,
  ReadResponse,
  SaveResponse,
  StateResponse,
  ValidateResponse,
  CheckToolsResponse,
  InstallToolResponse,
  SetupIntegrationResponse,
  InstallTemplatesResponse,
} from "./client-types";

async function send<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/themes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(`The app server returned ${response.status} without a JSON body.`);
  }
}

export function fetchState(): Promise<StateResponse> {
  return fetch("/api/state", { cache: "no-store" }).then(async (response) => {
    const data = (await response.json()) as StateResponse;
    if (!response.ok) throw new Error(data.error ?? "Could not read Omarchy.");
    return data;
  });
}

export const api = {
  readTheme: (name: string) => send<ReadResponse>({ action: "read", name }),
  save: (project: unknown, options: { overwriteCloned?: boolean; skipPreview?: boolean } = {}) =>
    send<SaveResponse>({ action: "save", project, ...options }),
  validate: (project: unknown) => send<ValidateResponse>({ action: "validate", project }),
  preview: (project: unknown) => send<PreviewResponse>({ action: "preview", project }),
  exportZip: (project: unknown, includeWallpapers = true) =>
    send<ExportResponse>({ action: "export", project, includeWallpapers }),
  importZip: (dataBase64: string, name?: string) =>
    send<ImportResponse>({ action: "import", dataBase64, name }),
  remove: (name: string) => send<{ ok: boolean; backup: string | null; error?: string }>({ action: "delete", name }),
  duplicate: (from: string, to: string) =>
    send<{ ok: boolean; path: string; error?: string }>({ action: "duplicate", from, to }),
  rename: (from: string, to: string) =>
    send<{ ok: boolean; name: string; error?: string }>({ action: "rename", from, to }),
  apply: (name: string) => send<ApplyResponse>({ action: "apply", name }),
  revert: () => send<ApplyResponse>({ action: "revert" }),
  backups: () => send<BackupsResponse>({ action: "backups.list" }),
  restoreBackup: (backup: string) =>
    send<{ ok: boolean; theme: string; error?: string }>({ action: "backups.restore", backup }),
  addWallpaper: (name: string, filename: string, dataBase64: string) =>
    send<{ ok: boolean; filename: string; error?: string }>({
      action: "wallpaper.add",
      name,
      filename,
      dataBase64,
    }),
  removeWallpaper: (name: string, filename: string) =>
    send<{ ok: boolean; error?: string }>({ action: "wallpaper.remove", name, filename }),
  reorderWallpapers: (name: string, order: string[]) =>
    send<{ ok: boolean; backgrounds: string[]; error?: string }>({
      action: "wallpaper.reorder",
      name,
      order,
    }),
  drafts: () => send<DraftsResponse>({ action: "drafts.list" }),
  readDraft: (name: string) => send<{ ok: boolean; project: import("./types").Project; error?: string }>({
    action: "drafts.read",
    name,
  }),
  saveDraft: (project: unknown) => send<{ ok: boolean }>({ action: "drafts.save", project }),
  deleteDraft: (name: string) => send<{ ok: boolean }>({ action: "drafts.delete", name }),
  checkTools: () => send<CheckToolsResponse>({ action: "tools.check" }),
  installTool: (tool: "zsh" | "starship") => send<InstallToolResponse>({ action: "tools.install", tool }),
  setupIntegration: (tool: "zsh" | "starship") => send<SetupIntegrationResponse>({ action: "tools.setup", tool }),
  installTemplates: () => send<InstallTemplatesResponse>({ action: "tools.install-templates" }),
};

/** URL for a saved theme's preview.png or wallpaper. */
export function themeFileUrl(name: string, file: string): string {
  return `/api/file?name=${encodeURIComponent(name)}&file=${encodeURIComponent(file)}`;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  });
}

export function download(filename: string, dataBase64: string, mime = "application/zip"): void {
  const bytes = atob(dataBase64);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([buffer], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
