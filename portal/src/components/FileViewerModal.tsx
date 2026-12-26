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

  // Editable metadata fields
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
        setSavedNotice("Saved — Cwenar Bot updated immediately.");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/75 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-md border border-[#DED6C3] bg-[#FDFCF9] shadow-2xl">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-[#ECE6D8] bg-[#0F1D33] px-4 py-4 text-[#FDFCF9] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tracking-[0.16em] text-[#C4A055] uppercase">
                <span>{file?.original_ext ? file.original_ext.toUpperCase() : "FILE"}</span>
                <span>·</span>
                <span className="truncate">{file?.job_name || "Company / General"}</span>
                {file && (
                  <>
                    <span>·</span>
                    <span>
                      {file.size_bytes >= 1024 * 1024
                        ? `${(file.size_bytes / (1024 * 1024)).toFixed(2)} MB`
                        : `${Math.max(1, Math.round(file.size_bytes / 1024))} KB`}
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-0.5 break-words font-display text-xl leading-tight sm:truncate sm:text-2xl">
                {file?.filename || "Loading file…"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="shrink-0 rounded p-2 text-[#FDFCF9]/80 hover:bg-white/10 hover:text-white sm:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {file && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onAskBotAboutFile(file);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded bg-[#A9873F] px-3.5 py-2 text-xs font-bold tracking-[0.12em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Ask Bot
                </button>
                <a
                  href={`/api/files/${encodeURIComponent(file.id)}/content`}
                  className="inline-flex items-center gap-1.5 rounded border border-[#FDFCF9]/35 px-3.5 py-2 text-xs font-bold tracking-[0.12em] text-[#FDFCF9] uppercase hover:bg-white/10"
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
              className="hidden rounded p-2 text-[#FDFCF9]/80 hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-[#ECE6D8] bg-[#F7F4EE] px-4 sm:px-5">
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-[11px] font-bold tracking-[0.1em] uppercase transition sm:px-4 sm:text-xs sm:tracking-[0.14em] ${
                activeTab === "preview"
                  ? "border-[#A9873F] text-[#0F1D33]"
                  : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
              }`}
            >
              {spreadsheet ? <Table2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              Preview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("text")}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-[11px] font-bold tracking-[0.1em] uppercase transition sm:px-4 sm:text-xs sm:tracking-[0.14em] ${
                activeTab === "text"
                  ? "border-[#A9873F] text-[#0F1D33]"
                  : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bot-Indexed Text</span>
              <span className="sm:hidden">Bot Text</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("details")}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-[11px] font-bold tracking-[0.1em] uppercase transition sm:px-4 sm:text-xs sm:tracking-[0.14em] ${
                activeTab === "details"
                  ? "border-[#A9873F] text-[#0F1D33]"
                  : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Details &amp; Notes</span>
              <span className="sm:hidden">Details</span>
            </button>
          </div>
          {file && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-800 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading || !file ? (
            <div className="flex h-full items-center justify-center gap-2 text-[#5A5546]">
              <Loader2 className="h-5 w-5 animate-spin text-[#A9873F]" />
              <span>Loading native file…</span>
            </div>
          ) : activeTab === "preview" ? (
            <div className="h-full">
              {isPdf ? (
                <iframe
                  title={file.filename}
                  src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                  className="h-[64vh] w-full rounded border border-[#DED6C3] bg-white"
                />
              ) : isImage ? (
                <div className="flex flex-col items-center justify-center rounded border border-[#DED6C3] bg-[#0B1628]/5 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/files/${encodeURIComponent(file.id)}/content?inline=1`}
                    alt={file.filename}
                    className="max-h-[60vh] w-auto rounded shadow"
                  />
                  {file.description && (
                    <p className="mt-3 max-w-2xl text-center text-sm text-[#4A4638]">
                      {file.description}
                    </p>
                  )}
                </div>
              ) : spreadsheet && spreadsheet.sheets.length > 0 ? (
                <div className="space-y-3">
                  {spreadsheet.sheets.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {spreadsheet.sheets.map((s, idx) => (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => setSheetIdx(idx)}
                          className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                            sheetIdx === idx
                              ? "border-[#0F1D33] bg-[#0F1D33] text-white"
                              : "border-[#DED6C3] bg-white text-[#0F1D33]"
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="overflow-x-auto rounded border border-[#DED6C3] bg-white">
                    <table className="min-w-full border-collapse text-left text-sm">
                      <tbody>
                        {spreadsheet.sheets[sheetIdx]?.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? "border-b-2 border-[#0F1D33] bg-[#F7F4EE] font-semibold text-[#0F1D33]"
                                : "border-b border-[#ECE6D8] hover:bg-[#F7F4EE]/50"
                            }
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="whitespace-pre-wrap px-3.5 py-2.5 align-top text-[#242C3A]"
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
                <pre className="whitespace-pre-wrap rounded border border-[#DED6C3] bg-white p-5 font-mono text-[13.5px] leading-relaxed text-[#0F1D33]">
                  {file.extracted_text}
                </pre>
              ) : (
                <div className="rounded-md border border-[#DED6C3] bg-[#F7F4EE] p-8 text-center">
                  <FileText className="mx-auto mb-3 h-10 w-10 text-[#A9873F]" />
                  <p className="font-display text-2xl text-[#0F1D33]">
                    Native binary file stored safely
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#5A5546]">
                    This {file.original_ext.toUpperCase() || "native"} file is preserved verbatim for download. Add notes or measurements in the{" "}
                    <strong>Details &amp; Notes</strong> tab so the Cwenar Bot can answer questions about it too.
                  </p>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/content`}
                    className="mt-5 inline-flex items-center gap-2 rounded bg-[#0F1D33] px-5 py-2.5 text-xs font-bold tracking-[0.15em] text-[#FDFCF9] uppercase hover:bg-[#16305B]"
                  >
                    <Download className="h-4 w-4" />
                    Download Original File
                  </a>
                </div>
              )}
            </div>
          ) : activeTab === "text" ? (
            <div className="space-y-3">
              <p className="text-sm text-[#5A5546]">
                This is the searchable text the <strong>Cwenar Bot</strong> reads when Dad asks questions about this file. You can edit or add dimensions from scanned plans below and save.
              </p>
              <textarea
                rows={16}
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                placeholder="No text extracted yet — paste or type key measurements, window schedules, or blueprint notes here so the bot can answer questions from this file."
                className="w-full rounded border border-[#CFC6B2] bg-white p-4 font-mono text-[13.5px] leading-relaxed text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-emerald-800">{savedNotice}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveMeta}
                  className="inline-flex items-center gap-2 rounded bg-[#A9873F] px-5 py-2.5 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Indexed Text
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveMeta} className="mx-auto max-w-2xl space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                    Assigned Job
                  </label>
                  <select
                    value={jobId}
                    onChange={(e) => setJobId(e.target.value)}
                    className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33]"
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
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FileCategory)}
                    className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33]"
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
                <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                  Field Notes &amp; Description
                </label>
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px] text-[#0F1D33]"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-sm font-medium text-emerald-800">{savedNotice}</span>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded bg-[#A9873F] px-5 py-2.5 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Details
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
