import { NextResponse } from "next/server";
import {
  addBackground,
  applyTheme,
  deleteDraft,
  deleteTheme,
  duplicateTheme,
  exportThemeZip,
  generatePreviewFor,
  importThemeZip,
  listBackups,
  listDrafts,
  readDraft,
  readTheme,
  removeBackground,
  renameTheme,
  reorderBackgrounds,
  restoreBackup,
  revertTheme,
  saveTheme,
  ThemeMakerError,
} from "@/lib/omarchy";
import { generateThemeFiles } from "@/lib/generate";
import { normalizeProject } from "@/lib/project";
import { validateFiles } from "@/lib/validate";
import { checkTools, installTool, setupIntegration, installTemplates } from "@/lib/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = Record<string, unknown>;

function failure(error: unknown): NextResponse {
  if (error instanceof ThemeMakerError) {
    return NextResponse.json(
      { ok: false, error: error.message, issues: error.issues },
      { status: error.status },
    );
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

function stringField(body: Body, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || !value) throw new ThemeMakerError(`Missing "${key}".`);
  return value;
}

export async function POST(request: Request) {
  try {
    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      throw new ThemeMakerError("The request body is not JSON.");
    }
    const action = String(body.action ?? "");

    switch (action) {
      case "read": {
        const result = await readTheme(stringField(body, "name"));
        return NextResponse.json({ ok: true, ...result });
      }
      case "save": {
        const result = await saveTheme(body.project, {
          overwriteCloned: body.overwriteCloned === true,
          skipPreview: body.skipPreview === true,
        });
        return NextResponse.json(result, { status: result.ok ? 200 : 422 });
      }
      case "validate": {
        const project = normalizeProject(body.project);
        const files = generateThemeFiles(project);
        const report = await validateFiles(files, project.palette, project);
        return NextResponse.json({ ok: true, report, files: files.map((file) => file.path) });
      }
      case "preview": {
        const project = normalizeProject(body.project);
        const png = await generatePreviewFor(project);
        return NextResponse.json({
          ok: true,
          png: png ? Buffer.from(png).toString("base64") : null,
        });
      }
      case "export": {
        const result = await exportThemeZip(body.project, {
          includeWallpapers: body.includeWallpapers !== false,
        });
        return NextResponse.json({
          ok: true,
          filename: result.filename,
          zip: Buffer.from(result.data).toString("base64"),
        });
      }
      case "import": {
        const result = await importThemeZip(
          stringField(body, "dataBase64"),
          typeof body.name === "string" ? body.name : undefined,
        );
        return NextResponse.json(result);
      }
      case "delete": {
        const result = await deleteTheme(stringField(body, "name"));
        return NextResponse.json(result);
      }
      case "duplicate": {
        const result = await duplicateTheme(stringField(body, "from"), stringField(body, "to"));
        return NextResponse.json(result);
      }
      case "rename": {
        const result = await renameTheme(stringField(body, "from"), stringField(body, "to"));
        return NextResponse.json(result);
      }
      case "apply": {
        const result = await applyTheme(stringField(body, "name"));
        return NextResponse.json(result, { status: result.ok ? 200 : 500 });
      }
      case "revert": {
        const result = await revertTheme();
        return NextResponse.json(result, { status: result.ok ? 200 : 500 });
      }
      case "backups.list": {
        return NextResponse.json({ ok: true, backups: await listBackups() });
      }
      case "backups.restore": {
        return NextResponse.json(await restoreBackup(stringField(body, "backup")));
      }
      case "wallpaper.add": {
        const name = stringField(body, "name");
        const filename = stringField(body, "filename");
        const dataBase64 = stringField(body, "dataBase64");
        const result = await addBackground(name, { filename, dataBase64 });
        return NextResponse.json({ ok: true, ...result });
      }
      case "wallpaper.remove": {
        await removeBackground(stringField(body, "name"), stringField(body, "filename"));
        return NextResponse.json({ ok: true });
      }
      case "wallpaper.reorder": {
        if (!Array.isArray(body.order) || !body.order.every((entry) => typeof entry === "string")) {
          throw new ThemeMakerError("order must be a list of wallpaper file names.");
        }
        const result = await reorderBackgrounds(stringField(body, "name"), body.order as string[]);
        return NextResponse.json({ ok: true, backgrounds: result });
      }
      case "drafts.list": {
        return NextResponse.json({ ok: true, drafts: await listDrafts() });
      }
      case "drafts.read": {
        const project = await readDraft(stringField(body, "name"));
        if (!project) throw new ThemeMakerError("No draft with that name.", { status: 404 });
        return NextResponse.json({ ok: true, project });
      }
      case "drafts.save": {
        const project = normalizeProject(body.project);
        const { saveDraft } = await import("@/lib/omarchy");
        await saveDraft(project);
        return NextResponse.json({ ok: true });
      }
      case "drafts.delete": {
        await deleteDraft(stringField(body, "name"));
        return NextResponse.json({ ok: true });
      }
      case "tools.check": {
        const result = await checkTools();
        return NextResponse.json({ ok: true, ...result });
      }
      case "tools.install": {
        const tool = stringField(body, "tool") as "zsh" | "starship";
        const result = await installTool(tool);
        return NextResponse.json(result, { status: result.ok ? 200 : 500 });
      }
      case "tools.setup": {
        const tool = stringField(body, "tool") as "zsh" | "starship";
        const result = await setupIntegration(tool);
        return NextResponse.json(result, { status: result.ok ? 200 : 500 });
      }
      case "tools.install-templates": {
        const result = await installTemplates();
        return NextResponse.json(result, { status: result.ok ? 200 : 500 });
      }
      default:
        throw new ThemeMakerError(`Unknown action "${action}".`);
    }
  } catch (error) {
    return failure(error);
  }
}
