import { describe, expect, it } from "vitest";
import { createProject } from "../lib/project";
import { paletteFromSeed, SEED_PRESETS } from "../lib/palette-ops";
import { generateThemeFiles } from "../lib/generate";
import { paletteOfColorsToml, validateColorsToml, validateFiles } from "../lib/validate";
import type { GeneratedFile, Project } from "../lib/types";

function allFilesProject(): Project {
  const base = createProject("validate-test", "dark", paletteFromSeed(SEED_PRESETS[2]));
  const files = Object.fromEntries(Object.keys(base.files).map((key) => [key, key !== "lightModeMarker"]));
  return {
    ...base,
    displayName: "Validate Test",
    style: { ...base.style, vscodeExtension: "acme.acme-theme" },
    files: files as Project["files"],
  };
}

const file = (path: string, content: string, kind: GeneratedFile["kind"] = "toml"): GeneratedFile => ({
  path,
  content,
  kind,
});

describe("validation", () => {
  it("accepts every file the generators write", async () => {
    const project = allFilesProject();
    const report = await validateFiles(generateThemeFiles(project), project.palette, project);
    expect(report.issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.files.map((entry) => entry.path)).toContain("colors.toml");
    expect(report.files.map((entry) => entry.path)).toContain("hyprland.lua");
  });

  it("reports a broken colors.toml", () => {
    const issues = validateColorsToml('mode = "dark"\naccent = "blue"\n');
    expect(issues.some((issue) => issue.key === "accent")).toBe(true);
    expect(issues.some((issue) => issue.key === "background")).toBe(true);
  });

  it("parses a colors.toml back into a palette", () => {
    const project = allFilesProject();
    const colors = generateThemeFiles(project).find((entry) => entry.path === "colors.toml")!;
    const palette = paletteOfColorsToml(String(colors.content));
    expect(palette).not.toBeNull();
    expect(palette!.background).toBe(project.palette.background);
    expect(palette!.accent).toBe(project.palette.accent);
  });

  it("catches broken TOML, JSON and unsafe paths", async () => {
    const report = await validateFiles([
      file("colors.toml", 'mode = "dark"\n[broken'),
      file("vscode.json", "{ not json", "json"),
      file("../escape.toml", 'x = "y"'),
    ]);
    const codes = report.issues.map((issue) => issue.code);
    expect(codes).toContain("toml.syntax");
    expect(codes).toContain("json.syntax");
    expect(codes).toContain("path.unsafe");
    expect(report.ok).toBe(false);
  });

  it("catches template placeholders and broken CSS", async () => {
    const report = await validateFiles([
      file("shell.toml", 'mode = "{{ mode }}"', "toml"),
      file("obsidian.css", "body { color: red;", "css"),
    ]);
    expect(report.issues.some((issue) => issue.code === "template.placeholder")).toBe(true);
    expect(report.issues.some((issue) => issue.code === "css.syntax")).toBe(true);
  });

  it("warns when VS Code is enabled without an extension", async () => {
    const project = { ...allFilesProject(), style: { ...allFilesProject().style, vscodeExtension: "" } };
    project.files = { ...project.files, vscode: true };
    const report = await validateFiles(generateThemeFiles(project), project.palette, project);
    expect(report.issues.some((issue) => issue.code === "vscode.extension-missing")).toBe(true);
  });
});
