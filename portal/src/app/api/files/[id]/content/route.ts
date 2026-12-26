import { sql } from "@/lib/db";
import {
  authenticateRequest,
  canPreviewInline,
  errorResponse,
  sanitizeFilename,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const [file] = await sql<{
    id: string;
    filename: string;
    mime_type: string;
    upload_complete: boolean;
  }>(
    `select id, filename, mime_type, upload_complete from native_files where id = $1`,
    [id],
  );

  if (!file || !file.upload_complete) {
    return errorResponse("File not found", 404);
  }

  const chunks = await sql<{ data_base64: string }>(
    `select data_base64 from file_chunks where file_id = $1 order by chunk_index asc`,
    [id],
  );

  if (chunks.length === 0) {
    return errorResponse("File contents missing", 404);
  }

  const buffer = Buffer.concat(
    chunks.map((c) => Buffer.from(c.data_base64, "base64")),
  );

  const url = new URL(request.url);
  const wantInline = url.searchParams.get("inline") === "1";
  const allowInline = wantInline && canPreviewInline(file.mime_type);
  const safeName = sanitizeFilename(file.filename);
  const contentType = allowInline
    ? file.mime_type
    : "application/octet-stream";

  return new Response(buffer, {
    status: 200,
    headers: {
      "content-type": contentType,
      "content-length": String(buffer.length),
      "content-disposition": `${allowInline ? "inline" : "attachment"}; filename="${safeName}"`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
