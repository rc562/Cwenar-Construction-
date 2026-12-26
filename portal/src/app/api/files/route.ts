import { sql } from "@/lib/db";
import { authenticateRequest, jsonResponse } from "@/lib/security";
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

export async function GET(request: Request) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const url = new URL(request.url);
  const jobId = url.searchParams.get("jobId")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const q = url.searchParams.get("q")?.trim() || "";

  const conditions: string[] = ["f.upload_complete = true"];
  const params: unknown[] = [];

  if (jobId === "company") {
    conditions.push("f.job_id is null");
  } else if (jobId) {
    params.push(jobId);
    conditions.push(`f.job_id = $${params.length}`);
  }

  if (category && VALID_CATEGORIES.has(category as FileCategory)) {
    params.push(category);
    conditions.push(`f.category = $${params.length}`);
  }

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `(f.filename ilike $${idx} or f.tags ilike $${idx} or f.description ilike $${idx} or f.extracted_text ilike $${idx} or coalesce(j.name, '') ilike $${idx})`,
    );
  }

  const files = await sql<NativeFileRecord>(
    `select
       f.id, f.job_id, j.name as job_name, f.filename, f.original_ext,
       f.mime_type, f.size_bytes, f.category, f.tags, f.description,
       left(f.extracted_text, 400) as extracted_text, f.extraction_status,
       '' as preview_json, f.upload_complete, f.is_sample, f.uploaded_by,
       f.created_at, f.updated_at
     from native_files f
     left join jobs j on j.id = f.job_id
     where ${conditions.join(" and ")}
     order by f.created_at desc
     limit 300`,
    params,
  );

  return jsonResponse({ files });
}
