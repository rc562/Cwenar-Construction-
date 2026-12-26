"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Download,
  MessageSquare,
  Trash2,
  Save,
  Loader2,
  FileText,
  Table2,
  Eye,
  Sparkles,
} from "lucide-react";
import {
  FILE_CATEGORY_META,
  type FileCategory,
  type JobRecord,
  type NativeFileRecord,
  type SpreadsheetPreview,
} from "@/lib/types";

interface FileViewerModalProps {
  fileId: string | null;
  jobs: JobRecord[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: () => void;
  onAskBotAboutFile: (file: NativeFileRecord) => void;
}

export function FileViewerModal({
  fileId,
  jobs,
  onClose,
  onUpdated,
  onDeleted,
  onAskBotAboutFile,
}: FileViewerModalProps) {
  const [file, setFile] = useState<NativeFileRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"preview" | "text" | "details">("preview");
  const [sheetIdx, setSheetIdx] = useState(0);

  const [jobId, setJobId] = useState("");
  const [category, setCategory] = useState<FileCategory>("other");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (!fileId) {
      setFile(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSavedNotice("");
    fetch(`/api/files/${encodeURIComponent(fileId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const rec = data.file as NativeFileRecord | undefined;
        if (rec) {
          setFile(rec);
          setJobId(rec.job_id ?? "");
          setCategory(rec.category);
          setTags(rec.tags);
          setDescription(rec.description);
          setExtractedText(rec.extracted_text);
          setSheetIdx(0);
          setActiveTab("preview");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  useEffect(() => {
    if (!fileId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fileId, onClose]);

  if (!fileId) return null;

  let spreadsheet: SpreadsheetPreview | null = null;
  if (file?.preview_json) {
    try {
      spreadsheet = JSON.parse(file.preview_json) as SpreadsheetPreview;
    } catch {
      spreadsheet = null;
    }
  }

  const isPdf = file?.mime_type === "application/pdf" || file?.original_ext === "pdf";
  const isImage =
    file?.mime_type.startsWith("image/") &&
    ["png", "jpg", "jpeg", "webp", "gif"].includes(file?.original_ext || "");

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setSaving(true);
    setSavedNotice("");
    try {
      const res = await fetch(`/api/files/${encodeURIComponent(file.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          job_id: jobId || "company",
          category,
          tags,
          description,
          extracted_text: extractedText,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setFile((prev) => (prev ? { ...prev, ...data.file } : data.file));
        setSavedNotice("Saved — Ask Cwenar updated.");
        onUpdated();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!file) return;
    if (!window.confirm(`Delete "${file.filename}" permanently?`)) return;
    await fetch(`/api/files/${encodeURIComponent(file.id)}`, {
      method: "DELETE",
    });
    onDeleted();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/45 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200/80"
      >
        {/* Clean Modern Modal Header */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <span className="font-mono-num rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 uppercase">
                  {file?.original_ext || "FILE"}
                </span>
                <span className="truncate font-medium text-slate-700">
                  {file?.job_name || "Company General"}
                </span>
                {file && (
                  <span className="font-mono-num text-slate-400">
                    {file.size_bytes >= 1024 * 1024
                      ? `${(file.size_bytes / (1024 * 1024)).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(file.size_bytes / 1024))} KB`}
                  </span>
                )}
              </div>
              <h2 className="mt-1 break-words text-lg font-bold text-[#0B1628] sm:truncate sm:text-xl">
                {file?.filename || "Loading…"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="shrink-0 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {file && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onAskBotAboutFile(file);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B4D]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#C9A456]" />
                  Ask Bot
                </button>
                <a
                  href={`/api/files/${encodeURIComponent(file.id)}/content`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F1EC] px-4 py-2 text-xs font-semibold text-[#0B1628] hover:bg-slate-200/80"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="hidden rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Segmented Sub-tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-[#FAF9F6] px-5 py-2.5">
          <div className="inline-flex rounded-full bg-[#ECEAE4] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "preview"
                  ? "bg-white text-[#0B1628] shadow-xs"
                  : "text-slate-600 hover:text-[#0B1628]"
              }`}
            >
              {spreadsheet ? <Table2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              Preview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("text")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "text"
                  ? "bg-white text-[#0B1628] shadow-xs"
                  : "text-slate-600 hover:text-[#0B1628]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Bot Text
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("details")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "details"
                  ? "bg-white text-[#0B1628] shadow-xs"
                  : "text-slate-600 hover:text-[#0B1628]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Details
            </button>
          </div>

          {file && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading || !file ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
              Loading file…
            </div>
          ) : activeTab === "preview" ? (
            <div className="h-full">
              {isPdf ? (
                <iframe
                  title={file.filename}
                  src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                  className="h-[64vh] w-full rounded-2xl border border-slate-200 bg-white"
                />
              ) : isImage ? (
                <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FAF9F6] p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                    alt={file.filename}
                    className="max-h-[60vh] w-auto rounded-xl shadow-md"
                  />
                  {file.description && (
                    <p className="mt-3 max-w-2xl text-center text-sm text-slate-600">
                      {file.description}
                    </p>
                  )}
                </div>
              ) : spreadsheet && spreadsheet.sheets.length > 0 ? (
                <div className="space-y-3">
                  {spreadsheet.sheets.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {spreadsheet.sheets.map((s, idx) => (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => setSheetIdx(idx)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            sheetIdx === idx
                              ? "bg-[#0B1628] text-white"
                              : "bg-[#F3F1EC] text-slate-700"
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="overflow-x-auto rounded-2xl border border-slate-200/90">
                    <table className="min-w-full border-collapse text-left text-xs sm:text-sm">
                      <tbody>
                        {spreadsheet.sheets[sheetIdx]?.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? "border-b border-slate-200 bg-[#FAF9F6] font-semibold text-[#0B1628]"
                                : "border-b border-slate-100 hover:bg-[#FAF9F6]/60"
                            }
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="whitespace-pre-wrap px-3.5 py-2.5 align-top text-slate-700"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : file.extracted_text ? (
                <pre className="font-mono-num whitespace-pre-wrap rounded-2xl border border-slate-200/80 bg-[#FAF9F6] p-5 text-[13px] leading-relaxed text-[#0B1628]">
                  {file.extracted_text}
                </pre>
              ) : (
                <div className="rounded-3xl bg-[#FAF9F6] p-10 text-center">
                  <FileText className="mx-auto mb-3 h-9 w-9 text-[#B8934A]" />
                  <p className="text-base font-bold text-[#0B1628]">
                    Original native file stored safely
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                    Download the original file anytime, or add notes in <strong>Details</strong> so Ask Cwenar can search it too.
                  </p>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/content`}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#162B4D]"
                  >
                    <Download className="h-4 w-4 text-[#C9A456]" />
                    Download Original
                  </a>
                </div>
              )}
            </div>
          ) : activeTab === "text" ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                This is the searchable text Ask Cwenar reads. Edit or add dimensions from scanned plans below.
              </p>
              <textarea
                rows={15}
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                placeholder="Paste or type measurements and specs from scanned drawings here…"
                className="font-mono-num w-full rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4 text-[13px] leading-relaxed text-[#0B1628] focus:border-[#B8934A] focus:bg-white focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-700">{savedNotice}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveMeta}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2 text-xs font-semibold text-white hover:bg-[#162B4D]"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-[#C9A456]" />}
                  Save Text
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveMeta} className="mx-auto max-w-xl space-y-4">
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
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FileCategory)}
                    className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#0B1628]"
                  >
                    {(Object.keys(FILE_CATEGORY_META) as FileCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {FILE_CATEGORY_META[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B1628]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Field Notes
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B1628]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-emerald-700">{savedNotice}</span>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#162B4D]"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-[#C9A456]" />}
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
