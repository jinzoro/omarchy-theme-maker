import { describe, expect, it } from "vitest";
import { createProject } from "../lib/project";
import {
  HISTORY_LIMIT,
  commit,
  createHistory,
  nextLabel,
  redo,
  topLabel,
  undo,
} from "../lib/history";

function withAccent(name: string, accent: string) {
  const project = createProject(name);
  return { ...project, palette: { ...project.palette, accent } };
}

describe("undo history", () => {
  it("walks back and forward through edits", () => {
    const start = createProject("history-test");
    let state = createHistory(start);
    const first = withAccent("history-test", "#ff0000");
    const second = withAccent("history-test", "#00ff00");
    state = commit(state, first, "set red");
    state = commit(state, second, "set green");

    expect(topLabel(state)).toBe("set green");
    state = undo(state);
    expect(state.present.palette.accent).toBe("#ff0000");
    expect(topLabel(state)).toBe("set red");
    expect(nextLabel(state)).toBe("set green");

    state = redo(state);
    expect(state.present.palette.accent).toBe("#00ff00");
    expect(nextLabel(state)).toBeNull();
  });

  it("drops the redo branch after a new edit", () => {
    let state = createHistory(createProject("history-test"));
    state = commit(state, withAccent("history-test", "#111111"), "one");
    state = commit(state, withAccent("history-test", "#222222"), "two");
    state = undo(state);
    state = commit(state, withAccent("history-test", "#333333"), "three");
    expect(nextLabel(state)).toBeNull();
    expect(state.present.palette.accent).toBe("#333333");
  });

  it("keeps a bounded number of steps", () => {
    let state = createHistory(createProject("history-test"));
    for (let index = 0; index < HISTORY_LIMIT + 20; index++) {
      state = commit(state, withAccent("history-test", `#0000${(index % 100).toString().padStart(2, "0")}`), `step ${index}`);
    }
    expect(state.past.length).toBe(HISTORY_LIMIT);
    for (let index = 0; index < HISTORY_LIMIT; index++) state = undo(state);
    expect(state.past.length).toBe(0);
    expect(undo(state)).toBe(state);
  });

  it("is a no-op at the ends", () => {
    const state = createHistory(createProject("history-test"));
    expect(undo(state)).toBe(state);
    expect(redo(state)).toBe(state);
    expect(topLabel(state)).toBeNull();
    expect(nextLabel(state)).toBeNull();
  });
});
