import crypto from "node:crypto";
import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  getViewerLabel,
  jsonResponse,
} from "@/lib/security";
import type { JobRecord, JobStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<JobStatus>([
  "estimating",
  "active",
  "punch_list",
  "completed",
]);

export async function GET(request: Request) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const jobs = await sql<JobRecord>(`
    select
      j.id, j.name, j.client_name, j.address, j.phone, j.status,
      j.scope_summary, j.notes, j.is_sample, j.created_by, j.created_at, j.updated_at,
      (select count(*)::int from native_files f where f.job_id = j.id and f.upload_complete = true) as file_count,
      (select count(*)::int from measurements m where m.job_id = j.id) as measurement_count
    from jobs j
    order by
      case j.status
        when 'active' then 1
        when 'estimating' then 2
        when 'punch_list' then 3
        else 4
      end,
      j.updated_at desc
  `);

  return jsonResponse({ jobs });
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

  const name = String(body.name ?? "").trim();
  if (!name || name.length > 160) {
    return errorResponse("Job name is required (max 160 characters)");
  }

  const statusRaw = String(body.status ?? "active").trim() as JobStatus;
  const status: JobStatus = VALID_STATUSES.has(statusRaw) ? statusRaw : "active";

  const id = `job-${crypto.randomUUID()}`;
  const clientName = String(body.client_name ?? "").trim().slice(0, 160);
  const address = String(body.address ?? "").trim().slice(0, 240);
  const phone = String(body.phone ?? "").trim().slice(0, 60);
  const scopeSummary = String(body.scope_summary ?? "").trim().slice(0, 2000);
  const notes = String(body.notes ?? "").trim().slice(0, 10000);

  const [job] = await sql<JobRecord>(
    `insert into jobs (id, name, client_name, address, phone, status, scope_summary, notes, is_sample, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, false, $9)
     returning *, 0 as file_count, 0 as measurement_count`,
    [
      id,
      name,
      clientName,
      address,
      phone,
      status,
      scopeSummary,
      notes,
      getViewerLabel(viewer),
    ],
  );

  return jsonResponse({ job }, 201);
}
