"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  FolderOpen,
  MapPin,
  Phone,
  Ruler,
  FileText,
  MessageSquare,
  Upload,
  Trash2,
  ArrowLeft,
  Save,
  Loader2,
  Pencil,
  X,
} from "lucide-react";
import {
  JOB_STATUS_META,
  MEASUREMENT_CATEGORY_META,
  type JobRecord,
  type JobStatus,
  type MeasurementCategory,
  type MeasurementRecord,
  type NativeFileRecord,
} from "@/lib/types";

interface JobsPanelProps {
  jobs: JobRecord[];
  selectedJobId: string | null;
  refreshKey: number;
  onSelectJob: (jobId: string | null) => void;
  onRefreshAll: () => void;
  onOpenUpload: (jobId: string) => void;
  onOpenFile: (fileId: string) => void;
  onAskBotAboutJob: (job: JobRecord) => void;
}

const STATUS_DOT: Record<JobStatus, string> = {
  active: "bg-emerald-500",
  estimating: "bg-amber-500",
  punch_list: "bg-sky-500",
  completed: "bg-slate-400",
};

export function JobsPanel({
  jobs,
  selectedJobId,
  refreshKey,
  onSelectJob,
  onRefreshAll,
  onOpenUpload,
  onOpenFile,
  onAskBotAboutJob,
}: JobsPanelProps) {
  const [showNewJob, setShowNewJob] = useState(false);
  const [newJob, setNewJob] = useState({
    name: "",
    client_name: "",
    address: "",
    phone: "",
    status: "active" as JobStatus,
    scope_summary: "",
    notes: "",
  });
  const [creatingJob, setCreatingJob] = useState(false);

  const [jobDetail, setJobDetail] = useState<JobRecord | null>(null);
  const [jobFiles, setJobFiles] = useState<NativeFileRecord[]>([]);
  const [jobMeasurements, setJobMeasurements] = useState<MeasurementRecord[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<"measurements" | "files" | "notes">("measurements");

  const [showMeasForm, setShowMeasForm] = useState(false);
  const [editingMeasId, setEditingMeasId] = useState<string | null>(null);
  const [measForm, setMeasForm] = useState({
    area: "",
    label: "",
    value: "",
    unit: "",
    category: "dimensions" as MeasurementCategory,
    notes: "",
  });
  const [savingMeas, setSavingMeas] = useState(false);

  const [editNotes, setEditNotes] = useState("");
  const [editScope, setEditScope] = useState("");
  const [editStatus, setEditStatus] = useState<JobStatus>("active");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState("");

  useEffect(() => {
    if (!selectedJobId) {
      setJobDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setNotesSavedMsg("");
    fetch(`/api/jobs/${encodeURIComponent(selectedJobId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.job) {
          setJobDetail(data.job);
          setJobFiles(data.files ?? []);
          setJobMeasurements(data.measurements ?? []);
          setEditNotes(data.job.notes ?? "");
          setEditScope(data.job.scope_summary ?? "");
          setEditStatus(data.job.status ?? "active");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedJobId, refreshKey]);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!newJob.name.trim()) return;
    setCreatingJob(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(newJob),
      });
      if (res.ok) {
        const data = await res.json();
        setNewJob({
          name: "",
          client_name: "",
          address: "",
          phone: "",
          status: "active",
          scope_summary: "",
          notes: "",
        });
        setShowNewJob(false);
        onRefreshAll();
        if (data.job?.id) onSelectJob(data.job.id);
      }
    } finally {
      setCreatingJob(false);
    }
  }

  async function handleSaveMeasurement(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJobId || !measForm.label.trim() || !measForm.value.trim()) return;
    setSavingMeas(true);
    try {
      if (editingMeasId) {
        await fetch(`/api/measurements/${encodeURIComponent(editingMeasId)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(measForm),
        });
      } else {
        await fetch("/api/measurements", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...measForm, job_id: selectedJobId }),
        });
      }
      setShowMeasForm(false);
      setEditingMeasId(null);
      setMeasForm({
        area: "",
        label: "",
        value: "",
        unit: "",
        category: "dimensions",
        notes: "",
      });
      onRefreshAll();
    } finally {
      setSavingMeas(false);
    }
  }

  async function handleDeleteMeasurement(id: string) {
    if (!window.confirm("Delete this measurement?")) return;
    await fetch(`/api/measurements/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    onRefreshAll();
  }

  async function handleSaveJobNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJobId) return;
    setSavingNotes(true);
    setNotesSavedMsg("");
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(selectedJobId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          scope_summary: editScope,
          notes: editNotes,
        }),
      });
      if (res.ok) {
        setNotesSavedMsg("Saved");
        onRefreshAll();
      }
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleDeleteJob(job: JobRecord) {
    if (!window.confirm(`Delete job "${job.name}" and its measurements? (Files remain in Company General)`)) {
      return;
    }
    await fetch(`/api/jobs/${encodeURIComponent(job.id)}`, { method: "DELETE" });
    onSelectJob(null);
    onRefreshAll();
  }

  function formatDisplayUnit(m: MeasurementRecord): string {
    if (!m.unit) return "";
    if (m.value.toLowerCase().includes(m.unit.toLowerCase())) return "";
    if ((m.unit === "in" || m.unit === "in/ft") && (m.value.includes('"') || m.value.includes("'"))) {
      return "";
    }
    return m.unit;
  }

  // JOB WORKSPACE DETAIL VIEW
  if (selectedJobId) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectJob(null)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200/90 transition hover:text-[#0B1628]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Jobs
          </button>

          {jobDetail && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenUpload(jobDetail.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0B1628] ring-1 ring-slate-200/90 transition hover:ring-slate-300"
              >
                <Upload className="h-3.5 w-3.5 text-[#B8934A]" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => onAskBotAboutJob(jobDetail)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#162B4D]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#C9A456]" />
                Ask Bot
              </button>
            </div>
          )}
        </div>

        {loadingDetail || !jobDetail ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
            Loading job…
          </div>
        ) : (
          <div className="space-y-5">
            {/* Sleek Clean Job Hero Card */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F1EC] px-3 py-1 text-xs font-semibold text-[#0B1628]">
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[jobDetail.status]}`} />
                      {JOB_STATUS_META[jobDetail.status]?.label ?? jobDetail.status}
                    </span>
                    {jobDetail.is_sample && (
                      <span className="rounded-full bg-[#F7F1E3] px-2.5 py-1 text-[11px] font-medium text-[#8A6B2D]">
                        Sample
                      </span>
                    )}
                  </div>
                  <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#0B1628] sm:text-3xl">
                    {jobDetail.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    {jobDetail.client_name && (
                      <span className="font-medium text-slate-700">{jobDetail.client_name}</span>
                    )}
                    {jobDetail.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#B8934A]" />
                        {jobDetail.address}
                      </span>
                    )}
                    {jobDetail.phone && (
                      <a
                        href={`tel:${jobDetail.phone.replace(/[^+\d]/g, "")}`}
                        className="inline-flex items-center gap-1 hover:text-[#0B1628]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#B8934A]" />
                        {jobDetail.phone}
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteJob(jobDetail)}
                  aria-label="Delete job"
                  className="rounded-full p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {jobDetail.scope_summary && (
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
                  {jobDetail.scope_summary}
                </p>
              )}

              {/* Segmented Sub-tabs */}
              <div className="mt-5 grid w-full grid-cols-3 rounded-full bg-[#F3F1EC] p-1 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setDetailTab("measurements")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 ${
                    detailTab === "measurements"
                      ? "bg-white text-[#0B1628] shadow-xs"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5 shrink-0 text-[#B8934A]" />
                  <span>Specs ({jobMeasurements.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("files")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 ${
                    detailTab === "files"
                      ? "bg-white text-[#0B1628] shadow-xs"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#B8934A]" />
                  <span>Files ({jobFiles.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("notes")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 ${
                    detailTab === "notes"
                      ? "bg-white text-[#0B1628] shadow-xs"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  Notes
                </button>
              </div>
            </div>

            {/* Tab Content */}
            {detailTab === "measurements" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    Indexed live for Ask Cwenar.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMeasId(null);
                      setMeasForm({
                        area: "",
                        label: "",
                        value: "",
                        unit: "",
                        category: "dimensions",
                        notes: "",
                      });
                      setShowMeasForm((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#162B4D]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#C9A456]" />
                    Add Spec
                  </button>
                </div>

                {showMeasForm && (
                  <form
                    onSubmit={handleSaveMeasurement}
                    className="space-y-3 rounded-2xl border border-[#B8934A]/50 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B1628]">
                        {editingMeasId ? "Edit Measurement" : "New Measurement"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMeasForm(false)}
                        className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Room / Area (e.g. Kitchen)"
                        value={measForm.area}
                        onChange={(e) => setMeasForm((p) => ({ ...p, area: e.target.value }))}
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Item / Spec *"
                        value={measForm.label}
                        onChange={(e) => setMeasForm((p) => ({ ...p, label: e.target.value }))}
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm"
                      />
                      <select
                        value={measForm.category}
                        onChange={(e) =>
                          setMeasForm((p) => ({
                            ...p,
                            category: e.target.value as MeasurementCategory,
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm"
                      >
                        {(Object.keys(MEASUREMENT_CATEGORY_META) as MeasurementCategory[]).map(
                          (k) => (
                            <option key={k} value={k}>
                              {MEASUREMENT_CATEGORY_META[k].label}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        placeholder={'Value (e.g. 36" W x 30" H)*'}
                        value={measForm.value}
                        onChange={(e) => setMeasForm((p) => ({ ...p, value: e.target.value }))}
                        className="font-mono-num rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm font-semibold"
                      />
                      <input
                        type="text"
                        placeholder="Unit (sq ft, cu yd…)"
                        value={measForm.unit}
                        onChange={(e) => setMeasForm((p) => ({ ...p, unit: e.target.value }))}
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Field notes"
                        value={measForm.notes}
                        onChange={(e) => setMeasForm((p) => ({ ...p, notes: e.target.value }))}
                        className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingMeas}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2 text-xs font-semibold text-white hover:bg-[#162B4D]"
                      >
                        <Save className="h-3.5 w-3.5 text-[#C9A456]" />
                        {savingMeas ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </form>
                )}

                {jobMeasurements.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center text-sm text-slate-500">
                    No measurements recorded yet. Tap <strong>Add Spec</strong> to log dimensions or rough openings.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {jobMeasurements.map((m) => {
                      const unit = formatDisplayUnit(m);
                      return (
                        <div
                          key={m.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[11px] font-semibold text-slate-400">
                                {m.area || "General"} ·{" "}
                                {MEASUREMENT_CATEGORY_META[m.category]?.label ?? m.category}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMeasId(m.id);
                                    setMeasForm({
                                      area: m.area,
                                      label: m.label,
                                      value: m.value,
                                      unit: m.unit,
                                      category: m.category,
                                      notes: m.notes,
                                    });
                                    setShowMeasForm(true);
                                  }}
                                  aria-label="Edit measurement"
                                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B1628]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMeasurement(m.id)}
                                  aria-label="Delete measurement"
                                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <h3 className="mt-1 text-sm font-semibold text-[#0B1628]">
                              {m.label}
                            </h3>
                            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#0B1628]">
                              {m.value}
                              {unit && (
                                <span className="ml-1 text-xs font-medium text-slate-500">
                                  {unit}
                                </span>
                              )}
                            </p>
                            {m.notes && (
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                {m.notes}
                              </p>
                            )}
                          </div>

                          {m.source_file_id && m.source_filename && (
                            <button
                              type="button"
                              onClick={() => onOpenFile(m.source_file_id!)}
                              className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#8A6B2D] ring-1 ring-slate-200/80 hover:bg-[#F7F1E3]"
                            >
                              <FileText className="h-3 w-3" />
                              <span className="truncate max-w-[220px]">{m.source_filename}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {detailTab === "files" && (
              <div>
                {jobFiles.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
                    <p className="text-sm text-slate-500">No files attached to this job yet.</p>
                    <button
                      type="button"
                      onClick={() => onOpenUpload(jobDetail.id)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#C9A456]" />
                      Upload Plans or Specs
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {jobFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onOpenFile(f.id)}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-[#B8934A] hover:shadow-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0B1628]">
                            {f.filename}
                          </p>
                          {f.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                              {f.description}
                            </p>
                          )}
                        </div>
                        <span className="font-mono-num shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase">
                          {f.original_ext || "FILE"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailTab === "notes" && (
              <form
                onSubmit={handleSaveJobNotes}
                className="max-w-3xl space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6"
              >
                <div className="max-w-xs">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as JobStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3 py-2 text-sm text-[#0B1628]"
                  >
                    {(Object.keys(JOB_STATUS_META) as JobStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {JOB_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Scope Summary
                  </label>
                  <textarea
                    rows={3}
                    value={editScope}
                    onChange={(e) => setEditScope(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B1628]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Field Notes &amp; Delivery Log
                  </label>
                  <textarea
                    rows={6}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-[#0B1628]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-700">{notesSavedMsg}</span>
                  <button
                    type="submit"
                    disabled={savingNotes}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#162B4D]"
                  >
                    <Save className="h-3.5 w-3.5 text-[#C9A456]" />
                    {savingNotes ? "Saving…" : "Save Notes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    );
  }

  // JOB DIRECTORY VIEW
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1628]">
            Jobs
          </h1>
          <p className="text-sm text-slate-500">
            Open any project for its files, room specs, and field notes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewJob((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#162B4D]"
        >
          <Plus className="h-4 w-4 text-[#C9A456]" />
          New Job
        </button>
      </div>

      {showNewJob && (
        <form
          onSubmit={handleCreateJob}
          className="space-y-4 rounded-3xl border border-[#B8934A]/50 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1628]">New Job Folder</h2>
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newJob.name}
              onChange={(e) => setNewJob((p) => ({ ...p, name: e.target.value }))}
              placeholder="Job Name (e.g. Doylestown Kitchen & Addition) *"
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
            <select
              value={newJob.status}
              onChange={(e) =>
                setNewJob((p) => ({ ...p, status: e.target.value as JobStatus }))
              }
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            >
              {(Object.keys(JOB_STATUS_META) as JobStatus[]).map((st) => (
                <option key={st} value={st}>
                  {JOB_STATUS_META[st].label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newJob.client_name}
              onChange={(e) => setNewJob((p) => ({ ...p, client_name: e.target.value }))}
              placeholder="Client / Homeowner"
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={newJob.address}
              onChange={(e) => setNewJob((p) => ({ ...p, address: e.target.value }))}
              placeholder="Jobsite Address"
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={newJob.phone}
              onChange={(e) => setNewJob((p) => ({ ...p, phone: e.target.value }))}
              placeholder="Phone"
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={newJob.scope_summary}
              onChange={(e) =>
                setNewJob((p) => ({ ...p, scope_summary: e.target.value }))
              }
              placeholder="Scope summary"
              className="rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingJob}
              className="rounded-full bg-[#0B1628] px-5 py-2 text-xs font-semibold text-white hover:bg-[#162B4D]"
            >
              {creatingJob ? "Creating…" : "Create Job"}
            </button>
          </div>
        </form>
      )}

      {jobs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-7 w-7 text-[#B8934A]" />
          <p className="text-base font-semibold text-[#0B1628]">No jobs yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create a job folder to organize plans, specs, and measurements.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              onClick={() => onSelectJob(job.id)}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-[#B8934A]/70 hover:shadow-[0_8px_24px_rgba(11,22,40,0.06)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F1EC] px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                    <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[job.status]}`} />
                    {JOB_STATUS_META[job.status]?.label ?? job.status}
                  </span>
                  {job.is_sample && (
                    <span className="text-[11px] font-medium text-slate-400">Sample</span>
                  )}
                </div>

                <h3 className="mt-3 text-lg font-bold tracking-tight text-[#0B1628] group-hover:text-[#8A6B2D]">
                  {job.name}
                </h3>

                {job.address && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B8934A]" />
                    <span className="truncate">{job.address}</span>
                  </p>
                )}

                {job.scope_summary && (
                  <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-slate-500">
                    {job.scope_summary}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5 text-[#B8934A]" />
                  {job.file_count ?? 0} {(job.file_count ?? 0) === 1 ? "file" : "files"}
                </span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1">
                  <Ruler className="h-3.5 w-3.5 text-blue-600" />
                  {job.measurement_count ?? 0} {(job.measurement_count ?? 0) === 1 ? "spec" : "specs"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
