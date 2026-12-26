import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const [existing] = await sql<MeasurementRecord>(
    `select * from measurements where id = $1`,
    [id],
  );
  if (!existing) return errorResponse("Measurement not found", 404);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const area =
    body.area !== undefined
      ? String(body.area).trim().slice(0, 120)
      : existing.area;
  const label =
    body.label !== undefined
      ? String(body.label).trim().slice(0, 160)
      : existing.label;
  const value =
    body.value !== undefined
      ? String(body.value).trim().slice(0, 160)
      : existing.value;
  if (!label || !value) {
    return errorResponse("Label and value cannot be empty");
  }
  const unit =
    body.unit !== undefined
      ? String(body.unit).trim().slice(0, 40)
      : existing.unit;
  const catRaw =
    body.category !== undefined
      ? (String(body.category).trim() as MeasurementCategory)
      : existing.category;
  const category = VALID_CATEGORIES.has(catRaw) ? catRaw : existing.category;
  const notes =
    body.notes !== undefined
      ? String(body.notes).trim().slice(0, 2000)
      : existing.notes;

  const [measurement] = await sql<MeasurementRecord>(
    `update measurements
     set area = $2, label = $3, value = $4, unit = $5, category = $6, notes = $7, is_sample = false, updated_at = now()
     where id = $1
     returning *`,
    [id, area, label, value, unit, category, notes],
  );

  return jsonResponse({ measurement });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  await sql(`delete from measurements where id = $1`, [id]);
  return jsonResponse({ deleted: true });
}
