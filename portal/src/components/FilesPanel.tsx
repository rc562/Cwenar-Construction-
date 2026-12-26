"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  Upload,
  Download,
  Eye,
  MessageSquare,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  FolderOpen,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  FILE_CATEGORY_META,
  type FileCategory,
  type JobRecord,
  type NativeFileRecord,
} from "@/lib/types";

interface FilesPanelProps {
  jobs: JobRecord[];
  refreshKey: number;
  onOpenUpload: (jobId?: string | null, droppedFiles?: File[]) => void;
  onOpenFile: (fileId: string) => void;
  onAskBotAboutFile: (file: NativeFileRecord) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileIcon({ ext, mime }: { ext: string; mime: string }) {
  if (["xlsx", "xls", "csv", "ods"].includes(ext)) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-800" />;
  }
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic"].includes(ext)) {
    return <ImageIcon className="h-5 w-5 text-[#2E6FB4]" />;
  }
  return <FileText className="h-5 w-5 text-[#A9873F]" />;
}

export function FilesPanel({
  jobs,
  refreshKey,
  onOpenUpload,
  onOpenFile,
  onAskBotAboutFile,
}: FilesPanelProps) {
  const [files, setFiles] = useState<NativeFileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (jobFilter) params.set("jobId", jobFilter);
    if (catFilter) params.set("category", catFilter);
    if (q.trim()) params.set("q", q.trim());

    fetch(`/api/files?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setFiles(data.files ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobFilter, catFilter, q, refreshKey]);

  return (
    <div className="space-y-5">
      {/* Quick Dropzone Banner */}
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
            onOpenUpload(
              jobFilter && jobFilter !== "company" ? jobFilter : null,
              Array.from(e.dataTransfer.files),
            );
          }
        }}
        className={`flex flex-col items-start justify-between gap-4 rounded-md border-2 border-dashed p-5 transition sm:flex-row sm:items-center ${
          dragOver
            ? "border-[#A9873F] bg-[#FDFCF9]"
            : "border-[#CFC6B2] bg-[#FDFCF9]/80"
        }`}
      >
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] text-[#A9873F] uppercase">
            All Native Files
          </p>
          <h2 className="font-display text-2xl text-[#0F1D33]">
            Drop any job file right here — PDFs, Excel takeoffs, Word docs, CAD, or site photos
          </h2>
          <p className="mt-1 text-sm text-[#5A5546]">
            Original files stay downloadable verbatim, while text &amp; tables are indexed automatically for Ask Cwenar.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onOpenUpload(jobFilter && jobFilter !== "company" ? jobFilter : null)
          }
          className="inline-flex shrink-0 items-center gap-2 rounded bg-[#A9873F] px-5 py-3 text-xs font-bold tracking-[0.16em] text-[#0B1628] uppercase transition hover:bg-[#C4A055]"
        >
          <Upload className="h-4 w-4" />
          Upload Files
        </button>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col gap-3 rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8776]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search filenames, tags, notes, or inside PDF / Excel / Word content…"
            className="h-11 w-full rounded border border-[#CFC6B2] bg-white pr-4 pl-10 text-[15px] text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
          />
        </div>

        <select
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="h-11 rounded border border-[#CFC6B2] bg-white px-3 text-sm font-medium text-[#0F1D33]"
        >
          <option value="">All Jobs</option>
          <option value="company">Company / General</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-11 rounded border border-[#CFC6B2] bg-white px-3 text-sm font-medium text-[#0F1D33]"
        >
          <option value="">All Categories</option>
          {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
            <option key={key} value={key}>
              {FILE_CATEGORY_META[key].label}
            </option>
          ))}
        </select>
      </div>

      {/* File List */}
      {loading ? (
        <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#5A5546]">
          <Loader2 className="h-4 w-4 animate-spin text-[#A9873F]" />
          Loading files…
        </div>
      ) : files.length === 0 ? (
        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-10 text-center">
          <FileText className="mx-auto mb-2.5 h-8 w-8 text-[#A9873F]" />
          <p className="font-display text-2xl text-[#0F1D33]">No matching files</p>
          <p className="mt-1 text-sm text-[#5A5546]">
            Try clearing a filter or upload your first native file above.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex min-w-0 flex-col justify-between overflow-hidden rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-4 transition hover:border-[#A9873F]"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-start justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#ECE6D8] bg-[#F7F4EE]">
                      <FileIcon ext={file.original_ext} mime={file.mime_type} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenFile(file.id)}
                        className="block w-full truncate text-left text-[15.5px] font-semibold text-[#0F1D33] hover:text-[#2E6FB4]"
                      >
                        {file.filename}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B6350]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#0F1D33]">
                          <FolderOpen className="h-3 w-3 text-[#A9873F]" />
                          {file.job_name || "Company / General"}
                        </span>
                        <span>·</span>
                        <span>{FILE_CATEGORY_META[file.category]?.label ?? file.category}</span>
                        <span>·</span>
                        <span>{formatBytes(Number(file.size_bytes))}</span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-[#0F1D33] px-2 py-0.5 text-[10.5px] font-bold tracking-wider text-[#FDFCF9] uppercase">
                    {file.original_ext || "FILE"}
                  </span>
                </div>

                {file.description && (
                  <p className="mt-2.5 line-clamp-2 text-sm text-[#4A4638]">
                    {file.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {file.extraction_status === "indexed" ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                      <Sparkles className="h-3 w-3" />
                      Bot Indexed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      Native Stored · Add Notes for Bot
                    </span>
                  )}
                  {file.is_sample && (
                    <span className="rounded border border-[#DED6C3] bg-[#F7F4EE] px-2 py-0.5 text-[11px] font-medium text-[#6B6350]">
                      Sample
                    </span>
                  )}
                  {file.tags
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .slice(0, 4)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[#F7F4EE] px-2 py-0.5 text-[11px] text-[#5A5546]"
                      >
                        #{tag}
                      </span>
                    ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECE6D8] pt-3">
                <button
                  type="button"
                  onClick={() => onOpenFile(file.id)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#CFC6B2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F1D33] hover:border-[#0F1D33]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Open &amp; Preview
                </button>
                <a
                  href={`/api/files/${encodeURIComponent(file.id)}/content`}
                  className="inline-flex items-center gap-1.5 rounded border border-[#CFC6B2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F1D33] hover:border-[#0F1D33]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => onAskBotAboutFile(file)}
                  className="ml-auto inline-flex items-center gap-1.5 rounded bg-[#0F1D33] px-3 py-1.5 text-xs font-semibold text-[#FDFCF9] hover:bg-[#16305B]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#C4A055]" />
                  Ask Bot
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
