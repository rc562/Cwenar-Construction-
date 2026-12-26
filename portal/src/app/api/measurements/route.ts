import crypto from "node:crypto";
import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  getViewerLabel,
  jsonResponse,
} from "@/lib/security";
import type { MeasurementCategory, MeasurementRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<MeasurementCategory>([
  "dimensions",
  "rough_opening",
  "takeoff",
  "structural",
  "finish",
  "site",
]);

export async function GET(request: Request) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const url = new URL(request.url);
  const jobId = url.searchParams.get("jobId")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const q = url.searchParams.get("q")?.trim() || "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (jobId) {
    params.push(jobId);
    conditions.push(`m.job_id = $${params.length}`);
  }
  if (category && VALID_CATEGORIES.has(category as MeasurementCategory)) {
    params.push(category);
    conditions.push(`m.category = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `(m.area ilike $${idx} or m.label ilike $${idx} or m.value ilike $${idx} or m.notes ilike $${idx} or j.name ilike $${idx})`,
    );
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  const measurements = await sql<MeasurementRecord>(
    `select m.*, j.name as job_name, f.filename as source_filename
     from measurements m
     join jobs j on j.id = m.job_id
     left join native_files f on f.id = m.source_file_id
     ${where}
     order by m.updated_at desc
     limit 500`,
    params,
  );

  return jsonResponse({ measurements });
}

export async function POST(request: Request) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const jobId = String(body.job_id ?? "").trim();
  const label = String(body.label ?? "").trim().slice(0, 160);
  const value = String(body.value ?? "").trim().slice(0, 160);
  if (!jobId || !label || !value) {
    return errorResponse("Job, label, and measurement value are required");
  }

  const [jobExists] = await sql<{ id: string }>(
    `select id from jobs where id = $1`,
    [jobId],
  );
  if (!jobExists) return errorResponse("Selected job does not exist", 404);

  const area = String(body.area ?? "").trim().slice(0, 120);
  const unit = String(body.unit ?? "").trim().slice(0, 40);
  const catRaw = String(body.category ?? "dimensions").trim() as MeasurementCategory;
  const category: MeasurementCategory = VALID_CATEGORIES.has(catRaw)
    ? catRaw
    : "dimensions";
  const notes = String(body.notes ?? "").trim().slice(0, 2000);
  const sourceFileId = body.source_file_id
    ? String(body.source_file_id).trim()
    : null;

  const id = `meas-${crypto.randomUUID()}`;
  const [measurement] = await sql<MeasurementRecord>(
    `insert into measurements (id, job_id, area, label, value, unit, category, notes, source_file_id, is_sample, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, $10)
     returning *`,
    [
      id,
      jobId,
      area,
      label,
      value,
      unit,
      category,
      notes,
      sourceFileId,
      getViewerLabel(viewer),
    ],
  );

  await sql(`update jobs set updated_at = now() where id = $1`, [jobId]);

  return jsonResponse({ measurement }, 201);
}
