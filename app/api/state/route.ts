import { NextResponse } from "next/server";
import { getPaths, listBackups, listDrafts, readInfo } from "@/lib/omarchy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const info = await readInfo();
    const [drafts, backups] = await Promise.all([listDrafts(), listBackups()]);
    const paths = getPaths();
    return NextResponse.json({
      ok: true,
      info,
      drafts,
      backups,
      paths: {
        userThemes: paths.userThemes,
        stockThemes: paths.stockThemes,
        appData: paths.appData,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not read Omarchy" },
      { status: 500 },
    );
  }
}
