import crypto from "node:crypto";
import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  getViewerLabel,
  jsonResponse,
} from "@/lib/security";
import type { BotThreadRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const threads = await sql<BotThreadRecord>(
    `select id, title, job_id, created_by, created_at, updated_at
     from bot_threads
     order by updated_at desc
     limit 40`,
  );

  return jsonResponse({ threads });
}

export async function POST(request: Request) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const title =
    String(body.title ?? "New Field Question").trim().slice(0, 120) ||
    "New Field Question";
  const jobIdRaw = String(body.jobId ?? "").trim();
  const jobId = jobIdRaw || null;
  if (jobId) {
    const [exists] = await sql<{ id: string }>(
      `select id from jobs where id = $1`,
      [jobId],
    );
    if (!exists) return errorResponse("Job not found", 404);
  }

  const id = `thread-${crypto.randomUUID()}`;
  const [thread] = await sql<BotThreadRecord>(
    `insert into bot_threads (id, title, job_id, created_by)
     values ($1, $2, $3, $4)
     returning *`,
    [id, title, jobId, getViewerLabel(viewer)],
  );

  return jsonResponse({ thread }, 201);
}
