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

    setProgress(`Uploading ${file.name}…`);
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
      setProgress(`Uploading ${file.name} (${c + 1}/${totalChunks})…`);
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

    setProgress(`Indexing ${file.name}…`);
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/45 p-4 backdrop-blur-xs"
      onClick={() => !uploading && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200/80"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#0B1628]">Upload Native Files</h2>
            <p className="text-xs text-slate-500">
              PDF, Excel, Word, CAD, photos — up to 25 MB each
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close upload dialog"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
              dragOver
                ? "border-[#B8934A] bg-[#FAF7F0]"
                : "border-slate-200 bg-[#FAF9F6] hover:border-slate-400"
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
            <Upload className="mx-auto mb-2 h-7 w-7 text-[#B8934A]" />
            <p className="text-sm font-semibold text-[#0B1628]">
              Drop files here or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Text &amp; tables are indexed automatically for Ask Cwenar
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <ul className="max-h-32 space-y-1.5 overflow-y-auto rounded-2xl bg-[#FAF9F6] p-2.5">
              {selectedFiles.map((f, idx) => (
                <li
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#B8934A]" />
                    <span className="truncate font-medium text-[#0B1628]">{f.name}</span>
                    <span className="font-mono-num shrink-0 text-slate-400">
                      {(f.size / 1024).toFixed(0)} KB
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="ml-2 text-slate-400 hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Job Folder
              </label>
              <select
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#0B1628]"
              >
                <option value="">Company General</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Type
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#0B1628]"
              >
                <option value="">Auto-detect</option>
                {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {FILE_CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (optional, e.g. kitchen, window schedule, framing)"
            className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B1628]"
          />

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or key measurements (great for scanned drawings & photos)"
            className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B1628]"
          />

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {progress && (
            <div className="flex items-center gap-2 rounded-xl bg-[#F7F1E3] px-3.5 py-2.5 text-xs font-medium text-[#0B1628]">
              <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
              <span>{progress}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#162B4D] disabled:opacity-40"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#C9A456]" />
              )}
              {uploading ? "Uploading…" : "Save & Index"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
