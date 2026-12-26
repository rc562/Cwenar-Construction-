import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from "@/lib/security";
import type { FileCategory, NativeFileRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<FileCategory>([
  "plans",
  "estimates",
  "specs",
  "proposals",
  "photos",
  "notes",
  "permits",
  "other",
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const [file] = await sql<NativeFileRecord>(
    `select f.*, j.name as job_name
     from native_files f
     left join jobs j on j.id = f.job_id
     where f.id = $1 and f.upload_complete = true`,
    [id],
  );
  if (!file) return errorResponse("File not found", 404);

  return jsonResponse({ file });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const [existing] = await sql<NativeFileRecord>(
    `select * from native_files where id = $1`,
    [id],
  );
  if (!existing) return errorResponse("File not found", 404);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  let jobId = existing.job_id;
  if (body.job_id !== undefined) {
    const raw = String(body.job_id ?? "").trim();
    jobId = raw && raw !== "company" ? raw : null;
    if (jobId) {
      const [exists] = await sql<{ id: string }>(
        `select id from jobs where id = $1`,
        [jobId],
      );
      if (!exists) return errorResponse("Target job not found", 404);
    }
  }

  const catRaw =
    body.category !== undefined
      ? (String(body.category).trim() as FileCategory)
      : existing.category;
  const category = VALID_CATEGORIES.has(catRaw) ? catRaw : existing.category;

  const tags =
    body.tags !== undefined
      ? String(body.tags).trim().slice(0, 400)
      : existing.tags;
  const description =
    body.description !== undefined
      ? String(body.description).trim().slice(0, 4000)
      : existing.description;
  const extractedText =
    body.extracted_text !== undefined
      ? String(body.extracted_text).trim().slice(0, 120_000)
      : existing.extracted_text;
  const extractionStatus =
    extractedText.length > 0 && existing.extraction_status !== "indexed"
      ? "indexed"
      : existing.extraction_status;

  const [file] = await sql<NativeFileRecord>(
    `update native_files
     set job_id = $2, category = $3, tags = $4, description = $5,
         extracted_text = $6, extraction_status = $7, is_sample = false, updated_at = now()
     where id = $1
     returning *`,
    [id, jobId, category, tags, description, extractedText, extractionStatus],
  );

  return jsonResponse({ file });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  await sql(`delete from native_files where id = $1`, [id]);
  return jsonResponse({ deleted: true });
}
