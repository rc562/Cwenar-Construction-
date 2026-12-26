import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from "@/lib/security";
import type {
  JobRecord,
  JobStatus,
  MeasurementRecord,
  NativeFileRecord,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<JobStatus>([
  "estimating",
  "active",
  "punch_list",
  "completed",
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;

  const [job] = await sql<JobRecord>(`select * from jobs where id = $1`, [id]);
  if (!job) {
    return errorResponse("Job not found", 404);
  }

  const [files, measurements] = await Promise.all([
    sql<NativeFileRecord>(
      `select id, job_id, filename, original_ext, mime_type, size_bytes, category, tags, description,
              left(extracted_text, 400) as extracted_text, extraction_status, '' as preview_json,
              upload_complete, is_sample, uploaded_by, created_at, updated_at
       from native_files
       where job_id = $1 and upload_complete = true
       order by created_at desc`,
      [id],
    ),
    sql<MeasurementRecord>(
      `select m.*, f.filename as source_filename
       from measurements m
       left join native_files f on f.id = m.source_file_id
       where m.job_id = $1
       order by m.area asc, m.label asc`,
      [id],
    ),
  ]);

  return jsonResponse({ job, files, measurements });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const [existing] = await sql<JobRecord>(`select * from jobs where id = $1`, [id]);
  if (!existing) return errorResponse("Job not found", 404);

  const name =
    body.name !== undefined
      ? String(body.name).trim().slice(0, 160)
      : existing.name;
  if (!name) return errorResponse("Job name cannot be empty");

  const statusRaw =
    body.status !== undefined
      ? (String(body.status).trim() as JobStatus)
      : existing.status;
  const status: JobStatus = VALID_STATUSES.has(statusRaw)
    ? statusRaw
    : existing.status;

  const clientName =
    body.client_name !== undefined
      ? String(body.client_name).trim().slice(0, 160)
      : existing.client_name;
  const address =
    body.address !== undefined
      ? String(body.address).trim().slice(0, 240)
      : existing.address;
  const phone =
    body.phone !== undefined
      ? String(body.phone).trim().slice(0, 60)
      : existing.phone;
  const scopeSummary =
    body.scope_summary !== undefined
      ? String(body.scope_summary).trim().slice(0, 2000)
      : existing.scope_summary;
  const notes =
    body.notes !== undefined
      ? String(body.notes).trim().slice(0, 10000)
      : existing.notes;

  const [job] = await sql<JobRecord>(
    `update jobs
     set name = $2, client_name = $3, address = $4, phone = $5,
         status = $6, scope_summary = $7, notes = $8, is_sample = false, updated_at = now()
     where id = $1
     returning *`,
    [id, name, clientName, address, phone, status, scopeSummary, notes],
  );

  return jsonResponse({ job });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  await sql(`delete from jobs where id = $1`, [id]);
  return jsonResponse({ deleted: true });
}
