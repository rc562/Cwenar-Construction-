"use client";

import React, { useRef, useState } from "react";
import { Upload, X, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import {
  CHUNK_SIZE_BYTES,
  FILE_CATEGORY_META,
  MAX_FILE_SIZE_BYTES,
  type FileCategory,
  type JobRecord,
  type NativeFileRecord,
} from "@/lib/types";

interface UploadModalProps {
  open: boolean;
  jobs: JobRecord[];
  defaultJobId?: string | null;
  initialFiles?: File[];
  onClose: () => void;
  onUploaded: (files: NativeFileRecord[]) => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function UploadModal({
  open,
  jobs,
  defaultJobId,
  initialFiles,
  onClose,
  onUploaded,
}: UploadModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>(initialFiles ?? []);
  const [jobId, setJobId] = useState<string>(defaultJobId ?? "");
  const [category, setCategory] = useState<string>("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  React.useEffect(() => {
    if (open) {
      setJobId(defaultJobId ?? "");
      if (initialFiles && initialFiles.length > 0) {
        setSelectedFiles(initialFiles);
      }
      setError("");
      setProgress("");
    }
  }, [open, defaultJobId, initialFiles]);

  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !uploading) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, uploading, onClose]);

  if (!open) return null;

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    const tooLarge = incoming.find((f) => f.size > MAX_FILE_SIZE_BYTES);
    if (tooLarge) {
      setError(`"${tooLarge.name}" is larger than 25 MB. Split or compress it first.`);
      return;
    }
    setError("");
    setSelectedFiles((prev) => [...prev, ...incoming]);
  }

  async function uploadSingleFile(file: File, index: number, total: number): Promise<NativeFileRecord> {
    if (file.size <= CHUNK_SIZE_BYTES) {
      setProgress(`Uploading ${file.name} (${index + 1}/${total})…`);
      const form = new FormData();
      form.append("file", file);
      form.append("jobId", jobId || "company");
      if (category) form.append("category", category);
      if (tags.trim()) form.append("tags", tags.trim());
      if (description.trim()) form.append("description", description.trim());

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to upload ${file.name}`);
      return data.file as NativeFileRecord;
    }

    // Chunked upload for larger blueprints / PDFs / CAD files (up to 25 MB)
    setProgress(`Starting chunked upload for ${file.name}…`);
    const initRes = await fetch("/api/files/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        phase: "init",
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        jobId: jobId || "company",
        category,
        tags: tags.trim(),
        description: description.trim(),
      }),
    });
    const initData = await initRes.json();
    if (!initRes.ok) throw new Error(initData.error || `Could not start upload for ${file.name}`);
    const fileId = initData.fileId as string;

    const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);
    for (let c = 0; c < totalChunks; c++) {
      setProgress(
        `Uploading ${file.name} — part ${c + 1} of ${totalChunks}…`,
      );
      const slice = file.slice(c * CHUNK_SIZE_BYTES, (c + 1) * CHUNK_SIZE_BYTES);
      const buf = await slice.arrayBuffer();
      const base64 = arrayBufferToBase64(buf);
      const chunkRes = await fetch("/api/files/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          phase: "chunk",
          fileId,
          chunkIndex: c,
          dataBase64: base64,
        }),
      });
      const chunkData = await chunkRes.json();
      if (!chunkRes.ok) throw new Error(chunkData.error || "Chunk upload failed");
    }

    setProgress(`Indexing text & specs from ${file.name}…`);
    const completeRes = await fetch("/api/files/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phase: "complete", fileId }),
    });
    const completeData = await completeRes.json();
    if (!completeRes.ok) throw new Error(completeData.error || "Could not finalize upload");
    return completeData.file as NativeFileRecord;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setError("Pick or drop at least one file to upload.");
      return;
    }
    setUploading(true);
    setError("");
    const uploaded: NativeFileRecord[] = [];
    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const record = await uploadSingleFile(selectedFiles[i], i, selectedFiles.length);
        uploaded.push(record);
      }
      setSelectedFiles([]);
      setTags("");
      setDescription("");
      setCategory("");
      onUploaded(uploaded);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setProgress("");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/70 p-4 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-md border border-[#DED6C3] bg-[#FDFCF9] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECE6D8] bg-[#0F1D33] px-6 py-4 text-[#FDFCF9]">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-[#C4A055] uppercase">
              Native File Vault
            </p>
            <h2 className="font-display text-2xl leading-tight">
              Upload Native Files
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close upload dialog"
            className="rounded p-2 text-[#FDFCF9]/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files.length > 0) {
                addFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-md border-2 border-dashed p-7 text-center transition ${
              dragOver
                ? "border-[#A9873F] bg-[#F7F4EE]"
                : "border-[#CFC6B2] bg-[#F7F4EE]/60 hover:border-[#0F1D33]"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Upload className="mx-auto mb-2.5 h-8 w-8 text-[#A9873F]" />
            <p className="text-base font-semibold text-[#0F1D33]">
              Drop blueprints, PDFs, spreadsheets, Word docs, CAD, or site photos
            </p>
            <p className="mt-1 text-sm text-[#5A5546]">
              Or click to browse · Up to 25 MB per file · PDF, DOCX, XLSX, CSV, DXF &amp; TXT are automatically indexed for the Cwenar Bot
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="space-y-2 rounded border border-[#ECE6D8] bg-[#F7F4EE] p-3">
              <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                <span>Selected ({selectedFiles.length})</span>
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="text-[#2E6FB4] hover:underline"
                >
                  Clear all
                </button>
              </div>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto">
                {selectedFiles.map((f, idx) => (
                  <li
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between rounded bg-[#FDFCF9] px-3 py-2 text-sm border border-[#ECE6D8]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-[#A9873F]" />
                      <span className="truncate font-medium text-[#0F1D33]">
                        {f.name}
                      </span>
                      <span className="shrink-0 text-xs text-[#6B6350]">
                        {(f.size / 1024).toFixed(0)} KB
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="ml-2 text-[#6B6350] hover:text-red-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Assign to Job
              </label>
              <select
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
              >
                <option value="">Company / General File</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                File Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
              >
                <option value="">Auto-detect from filename</option>
                {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {FILE_CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
              Tags (optional)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. kitchen, window schedule, structural, framing"
              className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
              Field Notes / Key Measurements (optional — helps the Bot read scanned plans &amp; photos)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Revised kitchen elevation Rev B — island is 108 in x 42 in, range hood RO 36x30..."
              className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {progress && (
            <div className="flex items-center gap-2 rounded border border-[#A9873F]/40 bg-[#F7F4EE] px-3.5 py-2.5 text-sm font-medium text-[#0F1D33]">
              <Loader2 className="h-4 w-4 animate-spin text-[#A9873F]" />
              <span>{progress}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#ECE6D8] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded border border-[#CFC6B2] bg-white px-5 py-2.5 text-xs font-bold tracking-[0.15em] text-[#0F1D33] uppercase hover:bg-[#F7F4EE]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="inline-flex items-center gap-2 rounded bg-[#A9873F] px-6 py-2.5 text-xs font-bold tracking-[0.15em] text-[#0B1628] uppercase transition hover:bg-[#C4A055] disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {uploading ? "Uploading…" : "Save & Index Files"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
