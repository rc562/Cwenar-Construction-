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

  const activeSheet = spreadsheet?.sheets[sheetIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/50 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="cw-hero-surface flex flex-col gap-3 px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
                <span className="font-mono-num rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-bold text-[#F0D69A] uppercase">
                  {file?.original_ext || "FILE"}
                </span>
                <span className="truncate font-semibold text-white">
                  {file?.job_name || "Company General"}
                </span>
                {file && (
                  <span className="font-mono-num text-white/65">
                    {file.size_bytes >= 1024 * 1024
                      ? `${(file.size_bytes / (1024 * 1024)).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(file.size_bytes / 1024))} KB`}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 break-words text-lg font-extrabold sm:truncate sm:text-2xl">
                {file?.filename || "Loading…"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="shrink-0 rounded-full p-2 text-white/75 hover:bg-white/10 hover:text-white sm:hidden"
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
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AE5E] to-[#B8903D] px-4 text-xs font-bold text-[#091324]"
                >
                  <MessageSquare className="h-4 w-4" />
                  Ask Bot
                </button>
                <a
                  href={`/api/files/${encodeURIComponent(file.id)}/content`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/12 px-4 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="hidden rounded-full p-2 text-white/75 hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center justify-between gap-2 bg-[#F3F0EA] px-5 py-3">
          <div className="inline-flex gap-1 rounded-2xl bg-white/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "preview"
                  ? "bg-[#0B1628] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#0B1628]"
              }`}
            >
              {spreadsheet ? <Table2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              Preview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("text")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "text"
                  ? "bg-[#0B1628] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#0B1628]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Bot Text
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("details")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "details"
                  ? "bg-[#0B1628] text-white shadow-xs"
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
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4] p-5">
          {loading || !file ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#C49D4E]" />
              Loading file…
            </div>
          ) : activeTab === "preview" ? (
            <div className="h-full">
              {isPdf ? (
                <iframe
                  title={file.filename}
                  src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                  className="h-[64vh] w-full rounded-2xl bg-white shadow-sm"
                />
              ) : isImage ? (
                <div className="flex flex-col items-center justify-center rounded-3xl bg-white p-5 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                    alt={file.filename}
                    className="max-h-[60vh] w-auto rounded-2xl shadow-md"
                  />
                  {file.description && (
                    <p className="mt-4 max-w-2xl text-center text-sm text-slate-600">
                      {file.description}
                    </p>
                  )}
                </div>
              ) : activeSheet && activeSheet.rows.length > 0 ? (
                <div className="space-y-4">
                  {spreadsheet && spreadsheet.sheets.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {spreadsheet.sheets.map((s, idx) => (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => setSheetIdx(idx)}
                          className={`rounded-xl px-4 py-2 text-xs font-bold ${
                            sheetIdx === idx
                              ? "bg-[#0B1628] text-white"
                              : "bg-white text-slate-700 shadow-xs"
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {/* Visual Item Cards instead of a cold spreadsheet grid */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeSheet.rows.slice(1).map((row, rIdx) => {
                      const headers = activeSheet.rows[0] ?? [];
                      return (
                        <div
                          key={rIdx}
                          className="cw-card rounded-2xl p-4"
                        >
                          <p className="text-base font-bold text-[#0B1628]">
                            {row[0] || `Row ${rIdx + 1}`}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {row.slice(1).map((cell, cIdx) =>
                              cell ? (
                                <span
                                  key={cIdx}
                                  className="rounded-xl bg-[#F3F0EA] px-3 py-1.5 text-xs text-slate-700"
                                >
                                  {headers[cIdx + 1] && (
                                    <span className="mr-1 font-bold text-slate-500">
                                      {headers[cIdx + 1]}:
                                    </span>
                                  )}
                                  <span className="font-semibold text-[#0B1628]">{cell}</span>
                                </span>
                              ) : null,
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : file.extracted_text ? (
                <pre className="font-mono-num cw-card whitespace-pre-wrap rounded-3xl p-6 text-[13.5px] leading-relaxed text-[#0B1628]">
                  {file.extracted_text}
                </pre>
              ) : (
                <div className="cw-card rounded-3xl p-10 text-center">
                  <FileText className="mx-auto mb-3 h-10 w-10 text-[#C49D4E]" />
                  <p className="text-lg font-bold text-[#0B1628]">
                    Original native file stored safely
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                    Download the original file anytime, or add notes in <strong>Details</strong> so Ask Cwenar can read it too.
                  </p>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/content`}
                    className="mt-5 inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white"
                  >
                    <Download className="h-4 w-4 text-[#E0BE74]" />
                    Download Original
                  </a>
                </div>
              )}
            </div>
          ) : activeTab === "text" ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-500">
                This is the searchable text Ask Cwenar reads. Edit or add dimensions from scanned plans below.
              </p>
              <textarea
                rows={15}
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                placeholder="Paste or type measurements and specs from scanned drawings here…"
                className="font-mono-num cw-card w-full rounded-3xl p-5 text-[13.5px] leading-relaxed text-[#0B1628] focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-700">{savedNotice}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveMeta}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#E0BE74]" />}
                  Save Text
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveMeta} className="cw-card mx-auto max-w-xl space-y-4 rounded-3xl p-6">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Job Folder
                  </label>
                  <select
                    value={jobId}
                    onChange={(e) => setJobId(e.target.value)}
                    className="h-12 w-full rounded-2xl bg-[#F3F0EA] px-4 text-sm font-semibold text-[#0B1628]"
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
                  <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FileCategory)}
                    className="h-12 w-full rounded-2xl bg-[#F3F0EA] px-4 text-sm font-semibold text-[#0B1628]"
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
                <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="h-12 w-full rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium text-[#0B1628]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Field Notes
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F0EA] px-4 py-3 text-sm text-[#0B1628]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-bold text-emerald-700">{savedNotice}</span>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#E0BE74]" />}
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
