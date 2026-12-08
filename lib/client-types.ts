import type { Issue, OmarchyInfo, Project, ValidationReport } from "./types";

export interface BackupEntry {
  name: string;
  path: string;
  at: string;
  reason: string;
}

export interface DraftEntry {
  name: string;
  savedAt: string;
}

export interface StateResponse {
  ok: boolean;
  info: OmarchyInfo;
  drafts: DraftEntry[];
  backups: BackupEntry[];
  paths: { userThemes: string; stockThemes: string; appData: string };
  error?: string;
}

export interface ReadResponse {
  ok: boolean;
  name: string;
  path: string;
  project: Project;
  colorsToml: string;
  backgrounds: string[];
  shippedFiles: string[];
  generatedByApp: string[];
  error?: string;
}

export interface SaveResponse {
  ok: boolean;
  name: string;
  path: string;
  backup: string | null;
  report: ValidationReport;
  preview: boolean;
  error?: string;
  issues?: Issue[];
}

export interface ValidateResponse {
  ok: true;
  report: ValidationReport;
  files: string[];
  error?: string;
}

export interface PreviewResponse {
  ok: boolean;
  png: string | null;
  error?: string;
}

export interface ExportResponse {
  ok: boolean;
  filename: string;
  zip: string;
  error?: string;
}

export interface ImportResponse {
  ok: boolean;
  name: string;
  files: number;
  backup: string | null;
  error?: string;
}

export interface ApplyResponse {
  ok: boolean;
  theme: string;
  previous: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  logPath: string;
  error?: string;
}

export interface BackupsResponse {
  ok: boolean;
  backups: BackupEntry[];
  error?: string;
}

export interface DraftsResponse {
  ok: boolean;
  drafts: DraftEntry[];
  error?: string;
}

export interface CheckToolsResponse {
  ok: boolean;
  zsh: boolean;
  starship: boolean;
  error?: string;
}

export interface InstallToolResponse {
  ok: boolean;
  error?: string;
}

export interface SetupIntegrationResponse {
  ok: boolean;
  error?: string;
}

export interface InstallTemplatesResponse {
  ok: boolean;
  error?: string;
}
