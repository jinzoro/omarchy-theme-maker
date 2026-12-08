#!/usr/bin/env node
/**
 * Verify the generated sample the way a person would:
 *   - validate every file with the app's validators
 *   - render preview.png and check it is a real PNG
 *   - run Omarchy's own `omarchy agent look theme` on the folder
 *
 * With --apply it also installs the sample into ~/.config/omarchy/themes,
 * applies it with `omarchy-theme-set` headless, confirms the switch, and then
 * restores whatever theme was active before. A backup is made before writing.
 */
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hasCommand } from "../lib/image";
import { getPaths, readTheme, saveTheme } from "../lib/omarchy";
import { renderPreviewPng } from "../lib/preview";
import { sampleProject } from "../lib/sample";
import { generateThemeFiles } from "../lib/generate";
import { validateFiles } from "../lib/validate";

async function main() {
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const project = sampleProject();
const dir = resolve(root, "samples", project.name);
const apply = process.argv.includes("--apply");

let failures = 0;
const pass = (message: string) => console.log(`  ok   ${message}`);
const fail = (message: string) => {
  failures++;
  console.error(`  FAIL ${message}`);
};

console.log(`Verifying ${dir}`);

/* 1. The files as generated, not as stored. */
const files = generateThemeFiles(project);
const report = await validateFiles(files, project.palette, project);
if (report.ok) pass(`${report.files.length} generated files parse and the palette clears its contrast floors`);
else {
  fail("the generated files do not validate");
  for (const issue of report.issues) {
    if (issue.severity === "error") console.error(`         ${issue.file ?? ""}: ${issue.message}`);
  }
}

/* 2. The folder on disk. */
for (const file of files) {
  try {
    const onDisk = await readFile(join(dir, file.path));
    const expected = typeof file.content === "string" ? Buffer.from(file.content) : Buffer.from(file.content);
    if (onDisk.equals(expected)) pass(`samples/${project.name}/${file.path} matches the generator`);
    else fail(`samples/${project.name}/${file.path} differs from the generator; run npm run sample`);
  } catch {
    fail(`samples/${project.name}/${file.path} is missing; run npm run sample`);
  }
}

try {
  const preview = await readFile(join(dir, "preview.png"));
  if (preview.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    pass(`preview.png is a PNG (${(preview.byteLength / 1024).toFixed(0)} KiB)`);
  } else {
    fail("preview.png is not a PNG");
  }
} catch {
  fail("preview.png is missing; run npm run sample");
}

const rendered = await renderPreviewPng(project);
if (rendered.byteLength > 10_000) pass("the app can render preview.png from the current project");
else fail("the preview renderer returned an unexpectedly small image");

const backgrounds = await readdir(join(dir, "backgrounds")).catch(() => [] as string[]);
if (backgrounds.length) pass(`${backgrounds.length} wallpapers: ${backgrounds.join(", ")}`);
else fail("samples/.../backgrounds is empty");

/* 3. Omarchy's own look pass. */
const look = spawnSync("omarchy", ["agent", "look", "theme", dir], { encoding: "utf8" });
if (look.error) {
  fail(`could not run omarchy agent look theme: ${look.error.message}`);
} else if (look.status === 0) {
  pass("omarchy agent look theme found no problems");
} else {
  fail("omarchy agent look theme reported problems");
  if (look.stdout.trim()) console.error(look.stdout.trim());
  if (look.stderr.trim()) console.error(look.stderr.trim());
}

/* 4. Optionally install, apply and restore. */
if (apply) {
  if (!(await hasCommand("omarchy-theme-set"))) {
    fail("omarchy-theme-set is not on PATH, so --apply cannot run");
  } else {
    const paths = getPaths();
    const current = (await readFile(join(paths.stateCurrent, "theme.name"), "utf8").catch(() => "")).trim();
    if (!current) fail("could not read the active theme; refusing to apply");

    const installed = await saveTheme(project, { skipPreview: false });
    if (!installed.ok) {
      fail(`could not install the sample: ${installed.report.issues.map((issue) => issue.message).join("; ")}`);
    } else {
      pass(`installed into ${installed.path}${installed.backup ? " (previous copy backed up)" : ""}`);
      await copyFile(join(dir, "preview.png"), join(installed.path, "preview.png")).catch(() => {});
      for (const wallpaper of backgrounds) {
        await mkdir(join(installed.path, "backgrounds"), { recursive: true });
        await copyFile(join(dir, "backgrounds", wallpaper), join(installed.path, "backgrounds", wallpaper));
      }
      const read = await readTheme(project.name);
      if (read.backgrounds.length === backgrounds.length) pass("the installed theme lists every wallpaper");
      else fail("the installed theme does not list its wallpapers");

      try {
        const result = spawnSync("omarchy-theme-set", [project.name], {
          encoding: "utf8",
          env: { ...process.env, OMARCHY_THEME_HEADLESS: "1" },
          timeout: 120_000,
        });
        if (result.status === 0) pass(`omarchy-theme-set ${project.name} exited 0`);
        else {
          fail(`omarchy-theme-set ${project.name} exited ${result.status}`);
          console.error((result.stderr || result.stdout || "").slice(-4000));
        }
        const active = (await readFile(join(paths.stateCurrent, "theme.name"), "utf8").catch(() => "")).trim();
        if (active === project.name) pass(`the active theme is now ${active}`);
        else fail(`the active theme is ${active || "(unknown)"}, not ${project.name}`);

        const staged = await readDirSafe(join(paths.stateCurrent, "theme"));
        for (const expected of ["colors.toml", "shell.toml", "hyprland.lua", "vscode-theme.json", "preview.png"]) {
          if (staged.includes(expected)) pass(`Omarchy staged ${expected}`);
          else fail(`Omarchy did not stage ${expected}`);
        }
      } finally {
        const restored = spawnSync("omarchy-theme-set", [current], {
          encoding: "utf8",
          env: { ...process.env, OMARCHY_THEME_HEADLESS: "1" },
          timeout: 120_000,
        });
        if (restored.status === 0) {
          const active = (await readFile(join(paths.stateCurrent, "theme.name"), "utf8").catch(() => "")).trim();
          if (active === current) pass(`restored the previous theme, ${current}`);
          else fail(`restore was attempted but the active theme is ${active || "(unknown)"}`);
        } else {
          fail(`could not restore ${current}; run: omarchy theme set ${current}`);
        }
      }
    }
  }
}

if (failures) {
  console.error(`\n${failures} check${failures === 1 ? "" : "s"} failed.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll checks passed${apply ? ", including a real apply and restore" : ""}.`);
  if (!apply) console.log("Run `npm run verify -- --apply` to install, apply and restore it too.");
}


}

async function readDirSafe(path: string): Promise<string[]> {
  try {
    return await readdir(path);
  } catch {
    return [];
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
