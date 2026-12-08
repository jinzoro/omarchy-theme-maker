#!/usr/bin/env node
/**
 * Generate the reference theme in samples/ straight from the app's generators.
 * This is the same code the server writes for a saved theme, without touching
 * ~/.config/omarchy. Run `npm run sample`.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateThemeFiles } from "../lib/generate";
import { svgToPng } from "../lib/image";
import { LICENSE_TEXT, themeReadme } from "../lib/omarchy";
import { renderPreviewPng } from "../lib/preview";
import { sampleProject, sampleWallpapers } from "../lib/sample";
import { validateFiles } from "../lib/validate";

async function main() {
const here = dirname(fileURLToPath(import.meta.url));
const project = sampleProject();
const root = resolve(here, "..");
const target = resolve(root, "samples", project.name);

if (!target.startsWith(resolve(root, "samples") + "/")) {
  throw new Error("Refusing to write outside samples/.");
}

await rm(target, { recursive: true, force: true });
await mkdir(join(target, "backgrounds"), { recursive: true });

const files = generateThemeFiles(project);
for (const file of files) {
  await writeFile(join(target, file.path), file.content);
}

const report = await validateFiles(files, project.palette, project);
if (!report.ok) {
  console.error("The sample does not validate:");
  for (const issue of report.issues) console.error(`  ${issue.severity}: ${issue.file ?? ""} ${issue.message}`);
  process.exitCode = 1;
}

const preview = await renderPreviewPng(project);
await writeFile(join(target, "preview.png"), preview);

for (const wallpaper of sampleWallpapers(project)) {
  const { png } = await svgToPng(wallpaper.svg, 3840, 2160);
  await writeFile(join(target, "backgrounds", wallpaper.name), png);
}

await writeFile(join(target, "README.md"), themeReadme(project));
await writeFile(join(target, "LICENSE"), LICENSE_TEXT);
await writeFile(join(target, ".gitignore"), ".theme-maker.json\n");

const bytes = files.reduce(
  (total, file) => total + (typeof file.content === "string" ? Buffer.byteLength(file.content) : file.content.byteLength),
  0,
);
console.log(`Generated ${target}`);
console.log(`  ${files.length + 4} files (${(bytes / 1024).toFixed(1)} KiB of theme files)`);
console.log(`  ${report.files.length} validated, ${report.issues.length} issues`);
for (const issue of report.issues) console.log(`  ${issue.severity}: ${issue.message}`);

}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
