import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ThemeMakerError,
  getPaths,
  listBackgroundsIn,
  saveTheme,
  userThemePath,
} from "../lib/omarchy";
import { createProject, displayNameFor, isValidSlug, normalizeProject, slugify } from "../lib/project";

let home: string;
const previousHome = process.env.OTM_HOME;

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "otm-test-"));
  process.env.OTM_HOME = home;
  // A fake install with one stock theme.
  mkdirSync(join(home, "omarchy/themes/stock-theme/backgrounds"), { recursive: true });
  writeFileSync(
    join(home, "omarchy/themes/stock-theme/colors.toml"),
    'mode = "dark"\nbackground = "#101010"\nforeground = "#f0f0f0"\naccent = "#7aa2f7"\n',
  );
  writeFileSync(join(home, "omarchy/themes/stock-theme/backgrounds/1-field.png"), "not really a png");
});

afterAll(() => {
  if (previousHome === undefined) delete process.env.OTM_HOME;
  else process.env.OTM_HOME = previousHome;
  rmSync(home, { recursive: true, force: true });
});

describe("project names", () => {
  it("accepts safe slugs and rejects traversal", () => {
    for (const valid of ["my-theme", "a", "tea_house", "solar.punk", "c++", "v2-theme"]) {
      expect(isValidSlug(valid), valid).toBe(true);
    }
    for (const invalid of ["../escape", "Two Words", "", ".hidden", "-leading", "a".repeat(65), "a/b"]) {
      expect(isValidSlug(invalid), invalid).toBe(false);
    }
  });

  it("slugifies display names", () => {
    expect(slugify("  Tea House!! ")).toBe("tea-house");
    expect(slugify("V2_Theme")).toBe("v2_theme");
    expect(displayNameFor("tea-house")).toBe("Tea House");
  });

  it("refuses theme paths that escape the themes folder", () => {
    expect(() => userThemePath("../escape")).toThrow(ThemeMakerError);
    expect(() => userThemePath("tea house")).toThrow(ThemeMakerError);
    expect(userThemePath("tea-house")).toBe(join(home, ".config/omarchy/themes/tea-house"));
  });

  it("normalizes hostile project input", () => {
    const project = normalizeProject({
      name: "../etc/passwd",
      displayName: "  ",
      style: { shell: { barHeight: 9999 }, terminal: { fontSize: -4 } },
      files: { shell: "yes" },
    });
    expect(isValidSlug(project.name)).toBe(true);
    expect(project.displayName).toBeTruthy();
    expect(project.style.shell.barHeight).toBe(64);
    expect(project.style.terminal.fontSize).toBe(6);
    expect(project.files.shell).toBe(false);
  });
});

describe("theme folders", () => {
  it("lists wallpapers from any installed folder", async () => {
    const dir = join(home, "omarchy/themes/stock-theme");
    expect(await listBackgroundsIn(dir)).toEqual(["1-field.png"]);
    expect(await listBackgroundsIn(join(home, "missing"))).toEqual([]);
  });

  it("writes a theme and backs it up before overwriting", async () => {
    const project = createProject("written-theme");
    const first = await saveTheme(project, { skipPreview: true });
    expect(first.ok).toBe(true);
    expect(first.backup).toBeNull();
    const path = join(home, ".config/omarchy/themes/written-theme/colors.toml");
    expect(() => writeFileSync(path, "mode = \"dark\"\n")).not.toThrow();

    const second = await saveTheme(project, { skipPreview: true });
    expect(second.ok).toBe(true);
    expect(second.backup).toBeTruthy();
    const backups = getPaths().backups;
    expect(second.backup!.startsWith(backups)).toBe(true);
  });

  it("refuses to save an invalid theme name", async () => {
    await expect(saveTheme({ ...createProject("../escape") }, { skipPreview: true })).rejects.toBeInstanceOf(
      ThemeMakerError,
    );
  });
});
