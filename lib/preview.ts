import { svgToPng } from "./image";
import { renderPreviewSvg } from "./preview-svg";
import type { Project } from "./types";

export { renderPreviewSvg };

export async function renderPreviewPng(project: Project, width = 1600, height = 900): Promise<Buffer> {
  const { png } = await svgToPng(renderPreviewSvg(project, width, height), width, height);
  return png;
}
