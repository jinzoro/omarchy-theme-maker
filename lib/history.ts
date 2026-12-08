import type { Project } from "./types";

export interface HistoryEntry {
  project: Project;
  /** What the change did, so the toolbar can say "Undo: edit accent". */
  label: string;
}

export interface HistoryState {
  present: Project;
  past: HistoryEntry[];
  future: HistoryEntry[];
}

export const HISTORY_LIMIT = 120;

export function createHistory(project: Project): HistoryState {
  return { present: project, past: [], future: [] };
}

/** Record the current project, then show `next`. */
export function commit(state: HistoryState, next: Project, label: string): HistoryState {
  if (!next) return state;
  return {
    present: next,
    past: [...state.past, { project: state.present, label }].slice(-HISTORY_LIMIT),
    future: [],
  };
}

export function replacePresent(state: HistoryState, next: Project): HistoryState {
  return { ...state, present: next };
}

export function undo(state: HistoryState): HistoryState {
  const previous = state.past[state.past.length - 1];
  if (!previous) return state;
  return {
    present: previous.project,
    past: state.past.slice(0, -1),
    future: [{ project: state.present, label: previous.label }, ...state.future],
  };
}

export function redo(state: HistoryState): HistoryState {
  const next = state.future[0];
  if (!next) return state;
  return {
    present: next.project,
    past: [...state.past, { project: state.present, label: next.label }].slice(-HISTORY_LIMIT),
    future: state.future.slice(1),
  };
}

export function topLabel(state: HistoryState): string | null {
  return state.past.length ? state.past[state.past.length - 1].label : null;
}

export function nextLabel(state: HistoryState): string | null {
  return state.future.length ? state.future[0].label : null;
}
