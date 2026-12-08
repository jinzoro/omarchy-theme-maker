"use client";

import { useCallback, useReducer, useRef } from "react";
import {
  commit,
  createHistory,
  nextLabel,
  redo,
  replacePresent,
  topLabel,
  undo,
  type HistoryState,
} from "@/lib/history";
import type { Project } from "@/lib/types";

type Action =
  | { type: "update"; updater: (project: Project) => Project; label: string; push: boolean }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; project: Project };

function reducer(state: HistoryState, action: Action): HistoryState {
  switch (action.type) {
    case "update": {
      const next = action.updater(state.present);
      if (next === state.present) return state;
      if (!action.push) return { ...replacePresent(state, next), future: [] };
      return commit(state, next, action.label);
    }
    case "undo":
      return undo(state);
    case "redo":
      return redo(state);
    case "reset":
      return createHistory(action.project);
    default:
      return state;
  }
}

export function useProjectHistory(initial: Project) {
  const [state, dispatch] = useReducer(reducer, initial, createHistory);
  const last = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  const update = useCallback(
    (updater: (project: Project) => Project, label: string, coalesce?: string) => {
      const now = Date.now();
      const push = !(coalesce && last.current.key === coalesce && now - last.current.at < 1200);
      last.current = coalesce ? { key: coalesce, at: now } : { key: "", at: 0 };
      dispatch({ type: "update", updater, label, push });
    },
    [],
  );

  const undoNow = useCallback(() => {
    last.current = { key: "", at: 0 };
    dispatch({ type: "undo" });
  }, []);

  const redoNow = useCallback(() => {
    last.current = { key: "", at: 0 };
    dispatch({ type: "redo" });
  }, []);

  const reset = useCallback((project: Project) => {
    last.current = { key: "", at: 0 };
    dispatch({ type: "reset", project });
  }, []);

  return {
    project: state.present,
    update,
    undo: undoNow,
    redo: redoNow,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    undoLabel: topLabel(state),
    redoLabel: nextLabel(state),
  };
}
