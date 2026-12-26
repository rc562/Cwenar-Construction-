import crypto from "node:crypto";
import { sql } from "@/lib/db";
import {
  extractNativeFileContent,
  getExtension,
  guessCategory,
} from "@/lib/extract";
import {
  authenticateRequest,
  errorResponse,
  getViewerLabel,
  jsonResponse,
  sanitizeFilename,
} from "@/lib/security";
import {
  CHUNK_SIZE_BYTES,
  MAX_FILE_SIZE_BYTES,
  type FileCategory,
  type NativeFileRecord,
} from "@/lib/types";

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

async function saveCompleteSingleBuffer(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  jobId: string | null;
  categoryRaw: string;
  tags: string;
  description: string;
  uploadedBy: string;
}) {
  if (params.buffer.length === 0) {
    return errorResponse("File is empty");
  }
  if (params.buffer.length > MAX_FILE_SIZE_BYTES) {
    return errorResponse("File exceeds the 25 MB limit", 413);
  }

  const safeName = sanitizeFilename(params.filename);
  const ext = getExtension(safeName);
  const mime = (params.mimeType || "application/octet-stream").slice(0, 120);
  const category: FileCategory = VALID_CATEGORIES.has(
    params.categoryRaw as FileCategory,
  )
    ? (params.categoryRaw as FileCategory)
    : guessCategory(safeName, mime);

  const extraction = await extractNativeFileContent(
    params.buffer,
    safeName,
    mime,
  );
  const id = `file-${crypto.randomUUID()}`;

  await sql(
    `insert into native_files (
       id, job_id, filename, original_ext, mime_type, size_bytes, category,
       tags, description, extracted_text, extraction_status, preview_json,
       upload_complete, is_sample, uploaded_by
     ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, false, $13)`,
    [
      id,
      params.jobId,
      safeName,
      ext,
      mime,
      params.buffer.length,
      category,
      params.tags.slice(0, 400),
      params.description.slice(0, 4000),
      extraction.extractedText,
      extraction.extractionStatus,
      extraction.previewJson,
      params.uploadedBy,
    ],
  );

  let chunkIdx = 0;
  for (let offset = 0; offset < params.buffer.length; offset += CHUNK_SIZE_BYTES) {
    const slice = params.buffer.subarray(offset, offset + CHUNK_SIZE_BYTES);
    await sql(
      `insert into file_chunks (file_id, chunk_index, data_base64) values ($1, $2, $3)`,
      [id, chunkIdx, slice.toString("base64")],
    );
    chunkIdx++;
  }

  if (params.jobId) {
    await sql(`update jobs set updated_at = now() where id = $1`, [params.jobId]);
  }

  const [file] = await sql<NativeFileRecord>(
    `select f.id, f.job_id, j.name as job_name, f.filename, f.original_ext, f.mime_type, f.size_bytes,
            f.category, f.tags, f.description, left(f.extracted_text, 400) as extracted_text,
            f.extraction_status, '' as preview_json, f.upload_complete, f.is_sample, f.uploaded_by,
            f.created_at, f.updated_at
     from native_files f left join jobs j on j.id = f.job_id where f.id = $1`,
    [id],
  );

  return jsonResponse({ file }, 201);
}

export async function POST(request: Request) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const contentType = request.headers.get("content-type") ?? "";

  // Path A: Multipart single-file upload (convenient for smaller files / direct form posts)
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const entry = form.get("file");
    if (!(entry instanceof File)) {
      return errorResponse("Missing file field");
    }
    const jobIdRaw = String(form.get("jobId") ?? "").trim();
    const jobId = jobIdRaw && jobIdRaw !== "company" ? jobIdRaw : null;
    if (jobId) {
      const [exists] = await sql<{ id: string }>(
        `select id from jobs where id = $1`,
        [jobId],
      );
      if (!exists) return errorResponse("Selected job not found", 404);
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    return saveCompleteSingleBuffer({
      buffer,
      filename: entry.name || "uploaded-file",
      mimeType: entry.type || "application/octet-stream",
      jobId,
      categoryRaw: String(form.get("category") ?? "").trim(),
      tags: String(form.get("tags") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      uploadedBy: getViewerLabel(viewer),
    });
  }

  // Path B: Chunked JSON upload (supports up to 25 MB native PDFs/blueprints/CAD/spreadsheets safely across serverless request limits)
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const phase = String(body.phase ?? "");

  if (phase === "init") {
    const rawName = String(body.filename ?? "").trim();
    if (!rawName) return errorResponse("Filename is required");
    const sizeBytes = Number(body.sizeBytes ?? 0);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_SIZE_BYTES) {
      return errorResponse("File size must be between 1 byte and 25 MB", 413);
    }

    const jobIdRaw = String(body.jobId ?? "").trim();
    const jobId = jobIdRaw && jobIdRaw !== "company" ? jobIdRaw : null;
    if (jobId) {
      const [exists] = await sql<{ id: string }>(
        `select id from jobs where id = $1`,
        [jobId],
      );
      if (!exists) return errorResponse("Selected job not found", 404);
    }

    const safeName = sanitizeFilename(rawName);
    const ext = getExtension(safeName);
    const mime = String(body.mimeType ?? "application/octet-stream").slice(0, 120);
    const categoryRaw = String(body.category ?? "").trim();
    const category: FileCategory = VALID_CATEGORIES.has(categoryRaw as FileCategory)
      ? (categoryRaw as FileCategory)
      : guessCategory(safeName, mime);

    const id = `file-${crypto.randomUUID()}`;
    await sql(
      `insert into native_files (
         id, job_id, filename, original_ext, mime_type, size_bytes, category,
         tags, description, extracted_text, extraction_status, preview_json,
         upload_complete, is_sample, uploaded_by
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, '', 'none', '', false, false, $10)`,
      [
        id,
        jobId,
        safeName,
        ext,
        mime,
        Math.floor(sizeBytes),
        category,
        String(body.tags ?? "").trim().slice(0, 400),
        String(body.description ?? "").trim().slice(0, 4000),
        getViewerLabel(viewer),
      ],
    );

    return jsonResponse({ fileId: id }, 201);
  }

  if (phase === "chunk") {
    const fileId = String(body.fileId ?? "").trim();
    const chunkIndex = Number(body.chunkIndex);
    const dataBase64 = String(body.dataBase64 ?? "");
    if (!fileId || !Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 30) {
      return errorResponse("Invalid chunk parameters");
    }
    if (!dataBase64 || dataBase64.length > 3_200_000) {
      return errorResponse("Chunk payload invalid or too large", 413);
    }

    const [record] = await sql<{ id: string; upload_complete: boolean }>(
      `select id, upload_complete from native_files where id = $1`,
      [fileId],
    );
    if (!record) return errorResponse("Upload session not found", 404);
    if (record.upload_complete) return errorResponse("Upload already completed", 409);

    await sql(
      `insert into file_chunks (file_id, chunk_index, data_base64)
       values ($1, $2, $3)
       on conflict (file_id, chunk_index) do update set data_base64 = excluded.data_base64`,
      [fileId, chunkIndex, dataBase64],
    );

    return jsonResponse({ ok: true, chunkIndex });
  }

  if (phase === "complete") {
    const fileId = String(body.fileId ?? "").trim();
    if (!fileId) return errorResponse("fileId is required");

    const [record] = await sql<NativeFileRecord>(
      `select * from native_files where id = $1`,
      [fileId],
    );
    if (!record) return errorResponse("Upload session not found", 404);

    const chunks = await sql<{ chunk_index: number; data_base64: string }>(
      `select chunk_index, data_base64 from file_chunks where file_id = $1 order by chunk_index asc`,
      [fileId],
    );
    if (chunks.length === 0) {
      return errorResponse("No file data chunks uploaded");
    }

    const buffers = chunks.map((c) => Buffer.from(c.data_base64, "base64"));
    const fullBuffer = Buffer.concat(buffers);
    if (fullBuffer.length > MAX_FILE_SIZE_BYTES) {
      await sql(`delete from native_files where id = $1`, [fileId]);
      return errorResponse("Assembled file exceeds 25 MB limit", 413);
    }

    const extraction = await extractNativeFileContent(
      fullBuffer,
      record.filename,
      record.mime_type,
    );

    await sql(
      `update native_files
       set size_bytes = $2,
           extracted_text = $3,
           extraction_status = $4,
           preview_json = $5,
           upload_complete = true,
           updated_at = now()
       where id = $1`,
      [
        fileId,
        fullBuffer.length,
        extraction.extractedText,
        extraction.extractionStatus,
        extraction.previewJson,
      ],
    );

    if (record.job_id) {
      await sql(`update jobs set updated_at = now() where id = $1`, [
        record.job_id,
      ]);
    }

    const [file] = await sql<NativeFileRecord>(
      `select f.id, f.job_id, j.name as job_name, f.filename, f.original_ext, f.mime_type, f.size_bytes,
              f.category, f.tags, f.description, left(f.extracted_text, 400) as extracted_text,
              f.extraction_status, '' as preview_json, f.upload_complete, f.is_sample, f.uploaded_by,
              f.created_at, f.updated_at
       from native_files f left join jobs j on j.id = f.job_id where f.id = $1`,
      [fileId],
    );

    return jsonResponse({ file });
  }

  return errorResponse("Unsupported upload phase");
}
