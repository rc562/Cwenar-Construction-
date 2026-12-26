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

function FileBadge({ ext, mime }: { ext: string; mime: string }) {
  if (["xlsx", "xls", "csv", "ods"].includes(ext)) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic"].includes(ext)) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
        <ImageIcon className="h-5 w-5" />
      </div>
    );
  }
  if (ext === "pdf") {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200/70">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7F1E3] text-[#8A6B2D] ring-1 ring-[#E6D6B0]/80">
      <FileText className="h-5 w-5" />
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
      className="relative space-y-5"
    >
      {/* Full-panel drag overlay */}
      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#0B1628]/25 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-[#B8934A] bg-white px-10 py-8 text-center shadow-2xl">
            <Upload className="mx-auto mb-2 h-8 w-8 text-[#B8934A]" />
            <p className="text-lg font-bold text-[#0B1628]">Drop native files to upload</p>
            <p className="text-sm text-slate-500">PDF, Excel, Word, CAD, photos — indexed automatically</p>
          </div>
        </div>
      )}

      {/* Clean Header + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1628]">
            Native Files
          </h1>
          <p className="text-sm text-slate-500">
            Drop plans, spreadsheets, specs, or photos anywhere on this screen.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenUpload(jobFilter && jobFilter !== "company" ? jobFilter : null)
          }
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#162B4D]"
        >
          <Upload className="h-3.5 w-3.5 text-[#C9A456]" />
          Upload Files
        </button>
      </div>

      {/* Unified Pill Search & Filter Strip */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search file names, notes, or text inside PDFs & spreadsheets…"
            className="h-11 w-full rounded-full border border-slate-200/90 bg-white pr-4 pl-10 text-[15px] text-[#0B1628] shadow-[0_1px_2px_rgba(15,23,42,0.02)] placeholder:text-slate-400 focus:border-[#B8934A] focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1 sm:flex-none">
            <select
              aria-label="Filter by job"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className="h-11 w-full appearance-none rounded-full border border-slate-200/90 bg-white pr-8 pl-4 text-xs font-medium text-slate-700 focus:border-[#B8934A] focus:outline-none sm:w-44"
            >
              <option value="">All Jobs</option>
              <option value="company">Company General</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative flex-1 sm:flex-none">
            <select
              aria-label="Filter by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-11 w-full appearance-none rounded-full border border-slate-200/90 bg-white pr-8 pl-4 text-xs font-medium text-slate-700 focus:border-[#B8934A] focus:outline-none sm:w-44"
            >
              <option value="">All Types</option>
              {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
                <option key={key} value={key}>
                  {FILE_CATEGORY_META[key].label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </div>

      {/* File Grid */}
      {loading ? (
        <div className="flex h-44 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
          Loading files…
        </div>
      ) : files.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-12 text-center">
          <Upload className="mx-auto mb-3 h-7 w-7 text-[#B8934A]" />
          <p className="text-base font-semibold text-[#0B1628]">No matching files</p>
          <p className="mt-1 text-sm text-slate-500">
            Clear your search or drop your first native file right here.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          {files.map((file) => (
            <div
              key={file.id}
              onClick={() => onOpenFile(file.id)}
              className="group flex min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-[#B8934A]/70 hover:shadow-[0_6px_20px_rgba(11,22,40,0.06)]"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-start gap-3">
                  <FileBadge ext={file.original_ext} mime={file.mime_type} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[15px] font-semibold text-[#0B1628] group-hover:text-[#8A6B2D]">
                        {file.filename}
                      </p>
                      <span className="font-mono-num shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 uppercase">
                        {file.original_ext || "FILE"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <FolderOpen className="h-3 w-3 text-[#B8934A]" />
                        {file.job_name || "Company General"}
                      </span>
                      <span>·</span>
                      <span className="font-mono-num">{formatBytes(Number(file.size_bytes))}</span>
                      {file.extraction_status === "indexed" && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Indexed
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {file.description && (
                  <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-slate-500">
                    {file.description}
                  </p>
                )}
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3"
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenFile(file.id)}
                    className="rounded-full bg-[#F3F1EC] px-3 py-1.5 text-xs font-medium text-[#0B1628] transition hover:bg-slate-200/80"
                  >
                    Open
                  </button>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/content`}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#0B1628]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Save
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => onAskBotAboutFile(file)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F1E3] px-3 py-1.5 text-xs font-semibold text-[#8A6B2D] transition hover:bg-[#EFE4CA]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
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
