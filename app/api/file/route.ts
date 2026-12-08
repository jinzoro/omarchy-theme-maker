import { NextResponse } from "next/server";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { ThemeMakerError, installedThemePath } from "@/lib/omarchy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mov": "video/quicktime",
  ".m4v": "video/x-m4v",
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const name = url.searchParams.get("name") ?? "";
  const file = url.searchParams.get("file") ?? "";
  try {
    const dir = installedThemePath(name);
    if (file !== "preview.png" && !file.startsWith("backgrounds/")) {
      throw new ThemeMakerError("Only preview.png and wallpapers can be served from a theme.");
    }
    if (file.includes("..") || file.startsWith("/") || file.includes("\0")) {
      throw new ThemeMakerError("Unsafe file name.");
    }
    const path = resolve(join(dir, file));
    if (!path.startsWith(resolve(dir) + sep)) {
      throw new ThemeMakerError("That path leaves the theme folder.");
    }
    if (!existsSync(path)) {
      return NextResponse.json({ ok: false, error: "That file is not there." }, { status: 404 });
    }
    const data = await readFile(path);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[extname(path).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const status = error instanceof ThemeMakerError ? error.status : 400;
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not read the file." },
      { status },
    );
  }
}
