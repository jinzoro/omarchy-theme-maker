import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface RenderResult {
  png: Buffer;
  tool: "rsvg-convert" | "magick";
}

function run(command: string, args: string[], input?: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["pipe", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk).slice(0, 4000);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited ${code}: ${stderr.trim()}`));
    });
    if (input) child.stdin.end(input);
    else child.stdin.end();
  });
}

/**
 * Rasterize an SVG with the tools Omarchy already installs. No headless
 * browser, no image library: rsvg-convert when it exists, else ImageMagick.
 */
export async function svgToPng(svg: string, width = 1600, height = 900): Promise<RenderResult> {
  const dir = await mkdtemp(join(tmpdir(), "otm-preview-"));
  const svgPath = join(dir, "preview.svg");
  const pngPath = join(dir, "preview.png");
  try {
    await writeFile(svgPath, svg, "utf8");
    try {
      await run("rsvg-convert", ["-w", String(width), "-h", String(height), "-o", pngPath, svgPath]);
      return { png: await readFile(pngPath), tool: "rsvg-convert" };
    } catch {
      await run("magick", ["-background", "none", "-density", "144", svgPath, "-resize", `${width}x${height}!`, pngPath]);
      return { png: await readFile(pngPath), tool: "magick" };
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function hasCommand(command: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn("sh", ["-c", `command -v -- ${JSON.stringify(command)} >/dev/null 2>&1`], {
      stdio: "ignore",
    });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}
