"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  Upload,
  Download,
  MessageSquare,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  FolderOpen,
  Loader2,
  ChevronDown,
  Eye,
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
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileTileBadge({ ext, mime }: { ext: string; mime: string }) {
  if (["xlsx", "xls", "csv", "ods"].includes(ext)) {
    return (
      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <FileSpreadsheet className="h-6 w-6" />
      </div>
    );
  }
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic"].includes(ext)) {
    return (
      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
        <ImageIcon className="h-6 w-6" />
      </div>
    );
  }
  if (ext === "pdf") {
    return (
      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
        <FileText className="h-6 w-6" />
      </div>
    );
  }
  return (
    <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#F7F0DF] text-[#9E7B34]">
      <FileText className="h-6 w-6" />
    </div>
  );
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
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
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
      className="relative space-y-6"
    >
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#0B1628]/35 backdrop-blur-xs">
          <div className="rounded-[28px] bg-white px-12 py-10 text-center shadow-2xl">
            <Upload className="mx-auto mb-3 h-10 w-10 text-[#C49D4E]" />
            <p className="text-xl font-extrabold text-[#0B1628]">Drop native files anywhere</p>
            <p className="mt-1 text-sm text-slate-500">
              Blueprints, PDFs, Excel takeoffs, Word docs, CAD, and photos
            </p>
          </div>
        </div>
      )}

      {/* Search & Filter Card */}
      <div className="cw-card rounded-[26px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1628]">
              Native File Vault
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Drop any job file onto this page — stored verbatim and indexed for Ask Cwenar.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenUpload(jobFilter && jobFilter !== "company" ? jobFilter : null)
            }
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#152A4A]"
          >
            <Upload className="h-4 w-4 text-[#E0BE74]" />
            Add Files
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search file names, tags, or inside PDFs & spreadsheets…"
              className="h-12 w-full rounded-2xl bg-[#F3F0EA] pr-4 pl-11 text-[15px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
            />
          </div>

          <div className="flex gap-2.5">
            <div className="relative flex-1 sm:flex-none">
              <select
                aria-label="Filter by job"
                value={jobFilter}
                onChange={(e) => setJobFilter(e.target.value)}
                className="h-12 w-full appearance-none rounded-2xl bg-[#F3F0EA] pr-9 pl-4 text-sm font-semibold text-[#0B1628] focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none sm:w-48"
              >
                <option value="">All Jobs</option>
                <option value="company">Company General</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative flex-1 sm:flex-none">
              <select
                aria-label="Filter by category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="h-12 w-full appearance-none rounded-2xl bg-[#F3F0EA] pr-9 pl-4 text-sm font-semibold text-[#0B1628] focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none sm:w-48"
              >
                <option value="">All Types</option>
                {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {FILE_CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Visual Document Gallery Cards */}
      {loading ? (
        <div className="flex h-44 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#C49D4E]" />
          Loading files…
        </div>
      ) : files.length === 0 ? (
        <div className="cw-card rounded-[28px] p-12 text-center">
          <Upload className="mx-auto mb-3 h-8 w-8 text-[#C49D4E]" />
          <p className="text-lg font-bold text-[#0B1628]">No matching files</p>
          <p className="mt-1 text-sm text-slate-500">
            Clear your search or drop your first native file anywhere on this screen.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {files.map((file) => (
            <div
              key={file.id}
              onClick={() => onOpenFile(file.id)}
              className="cw-card cw-card-hover group flex min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-[26px] p-5"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-start gap-4">
                  <FileTileBadge ext={file.original_ext} mime={file.mime_type} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-base font-bold text-[#0B1628] group-hover:text-[#9E7B34]">
                        {file.filename}
                      </h3>
                      <span className="font-mono-num shrink-0 rounded-xl bg-[#0B1628] px-2.5 py-1 text-[11px] font-bold text-white uppercase">
                        {file.original_ext || "FILE"}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F0EA] px-2.5 py-1 text-[#0B1628]">
                        <FolderOpen className="h-3.5 w-3.5 text-[#9E7B34]" />
                        {file.job_name || "Company General"}
                      </span>
                      <span className="font-mono-num">{formatBytes(Number(file.size_bytes))}</span>
                      {file.extraction_status === "indexed" && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Bot Indexed
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {file.description && (
                  <p className="mt-3.5 line-clamp-2 text-sm leading-relaxed text-slate-500">
                    {file.description}
                  </p>
                )}
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenFile(file.id)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F3F0EA] px-4 text-xs font-bold text-[#0B1628] transition hover:bg-[#EAE3D3]"
                  >
                    <Eye className="h-4 w-4" />
                    Preview
                  </button>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/content`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F3F0EA] px-4 text-xs font-bold text-[#0B1628] transition hover:bg-[#EAE3D3]"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => onAskBotAboutFile(file)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F7F0DF] px-4 text-xs font-bold text-[#8A6826] transition hover:bg-[#EFE2C2]"
                >
                  <MessageSquare className="h-4 w-4" />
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
