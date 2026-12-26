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
  ArrowRight,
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

const CAT_BADGE: Record<MeasurementCategory, string> = {
  dimensions: "bg-blue-50 text-blue-700",
  rough_opening: "bg-[#F7F0DF] text-[#8A6826]",
  takeoff: "bg-emerald-50 text-emerald-700",
  structural: "bg-indigo-50 text-indigo-700",
  finish: "bg-amber-50 text-amber-800",
  site: "bg-slate-100 text-slate-700",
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
    if (!window.confirm(`Delete job "${job.name}" and its specs? (Files stay in Company General)`)) {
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

  // JOB DETAIL VIEW
  if (selectedJobId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectJob(null)}
            className="cw-card inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#0B1628] transition hover:bg-[#FAF8F4]"
          >
            <ArrowLeft className="h-4 w-4 text-[#9E7B34]" />
            All Jobs
          </button>

          {jobDetail && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenUpload(jobDetail.id)}
                className="cw-card inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#0B1628] transition hover:bg-[#FAF8F4]"
              >
                <Upload className="h-4 w-4 text-[#9E7B34]" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => onAskBotAboutJob(jobDetail)}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white shadow-md transition hover:bg-[#152A4A]"
              >
                <MessageSquare className="h-4 w-4 text-[#E0BE74]" />
                Ask Bot
              </button>
            </div>
          )}
        </div>

        {loadingDetail || !jobDetail ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#C49D4E]" />
            Loading job…
          </div>
        ) : (
          <div className="space-y-6">
            {/* Project Overview Card — Zero Divider Lines */}
            <div className="cw-card rounded-[28px] p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#F3F0EA] px-3.5 py-1.5 text-xs font-bold text-[#0B1628]">
                      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[jobDetail.status]}`} />
                      {JOB_STATUS_META[jobDetail.status]?.label ?? jobDetail.status}
                    </span>
                    {jobDetail.is_sample && (
                      <span className="rounded-full bg-[#F7F0DF] px-3 py-1.5 text-xs font-bold text-[#8A6826]">
                        Sample Job
                      </span>
                    )}
                  </div>
                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B1628] sm:text-3xl">
                    {jobDetail.name}
                  </h1>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-500">
                    {jobDetail.client_name && (
                      <span className="font-semibold text-slate-700">{jobDetail.client_name}</span>
                    )}
                    {jobDetail.address && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-[#9E7B34]" />
                        {jobDetail.address}
                      </span>
                    )}
                    {jobDetail.phone && (
                      <a
                        href={`tel:${jobDetail.phone.replace(/[^+\d]/g, "")}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0B1628] hover:underline"
                      >
                        <Phone className="h-4 w-4 text-[#9E7B34]" />
                        {jobDetail.phone}
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteJob(jobDetail)}
                  aria-label="Delete job"
                  className="rounded-2xl p-2.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>

              {jobDetail.scope_summary && (
                <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-slate-600">
                  {jobDetail.scope_summary}
                </p>
              )}

              {/* Big Segmented Tabs */}
              <div className="mt-6 grid w-full grid-cols-3 gap-1.5 rounded-2xl bg-[#F3F0EA] p-1.5 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setDetailTab("measurements")}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold transition sm:gap-2 sm:px-4 sm:text-sm ${
                    detailTab === "measurements"
                      ? "bg-white text-[#0B1628] shadow-sm"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5 shrink-0 text-[#9E7B34] sm:h-4 sm:w-4" />
                  <span>Specs ({jobMeasurements.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("files")}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold transition sm:gap-2 sm:px-4 sm:text-sm ${
                    detailTab === "files"
                      ? "bg-white text-[#0B1628] shadow-sm"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#9E7B34] sm:h-4 sm:w-4" />
                  <span>Files ({jobFiles.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("notes")}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold transition sm:gap-2 sm:px-4 sm:text-sm ${
                    detailTab === "notes"
                      ? "bg-white text-[#0B1628] shadow-sm"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  Notes
                </button>
              </div>
            </div>

            {detailTab === "measurements" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 px-1">
                  <p className="text-sm font-medium text-slate-500">
                    Every measurement here is searchable in Ask Cwenar.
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
                    className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#152A4A]"
                  >
                    <Plus className="h-4 w-4 text-[#E0BE74]" />
                    Add Spec
                  </button>
                </div>

                {showMeasForm && (
                  <form
                    onSubmit={handleSaveMeasurement}
                    className="cw-card space-y-4 rounded-[26px] p-6 ring-2 ring-[#C49D4E]/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-[#0B1628]">
                        {editingMeasId ? "Edit Measurement" : "New Field Measurement"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMeasForm(false)}
                        className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Room / Area (e.g. Kitchen)"
                        value={measForm.area}
                        onChange={(e) => setMeasForm((p) => ({ ...p, area: e.target.value }))}
                        className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium text-[#0B1628]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Item / Spec *"
                        value={measForm.label}
                        onChange={(e) => setMeasForm((p) => ({ ...p, label: e.target.value }))}
                        className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium text-[#0B1628]"
                      />
                      <select
                        value={measForm.category}
                        onChange={(e) =>
                          setMeasForm((p) => ({
                            ...p,
                            category: e.target.value as MeasurementCategory,
                          }))
                        }
                        className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-semibold text-[#0B1628]"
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
                        className="font-mono-num h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-bold text-[#0B1628]"
                      />
                      <input
                        type="text"
                        placeholder="Unit (sq ft, cu yd…)"
                        value={measForm.unit}
                        onChange={(e) => setMeasForm((p) => ({ ...p, unit: e.target.value }))}
                        className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium text-[#0B1628]"
                      />
                      <input
                        type="text"
                        placeholder="Field notes"
                        value={measForm.notes}
                        onChange={(e) => setMeasForm((p) => ({ ...p, notes: e.target.value }))}
                        className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium text-[#0B1628]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingMeas}
                        className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white hover:bg-[#152A4A]"
                      >
                        <Save className="h-4 w-4 text-[#E0BE74]" />
                        {savingMeas ? "Saving…" : "Save Measurement"}
                      </button>
                    </div>
                  </form>
                )}

                {jobMeasurements.length === 0 ? (
                  <div className="cw-card rounded-[26px] p-10 text-center text-sm text-slate-500">
                    No measurements recorded yet. Tap <strong>Add Spec</strong> to log dimensions or rough openings.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {jobMeasurements.map((m) => {
                      const unit = formatDisplayUnit(m);
                      return (
                        <div
                          key={m.id}
                          className="cw-card flex flex-col justify-between rounded-[24px] p-5"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`rounded-xl px-2.5 py-1 text-xs font-bold ${
                                  CAT_BADGE[m.category] ?? "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {m.area || "General"}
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
                                  className="rounded-xl p-1.5 text-slate-400 hover:bg-[#F3F0EA] hover:text-[#0B1628]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMeasurement(m.id)}
                                  aria-label="Delete measurement"
                                  className="rounded-xl p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            <h3 className="mt-3 text-base font-bold text-[#0B1628]">
                              {m.label}
                            </h3>
                            <p className="font-mono-num mt-2 text-2xl font-extrabold tracking-tight text-[#0B1628]">
                              {m.value}
                              {unit && (
                                <span className="ml-1.5 whitespace-nowrap text-sm font-semibold text-slate-500">
                                  {unit}
                                </span>
                              )}
                            </p>
                            {m.notes && (
                              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                                {m.notes}
                              </p>
                            )}
                          </div>

                          {m.source_file_id && m.source_filename && (
                            <button
                              type="button"
                              onClick={() => onOpenFile(m.source_file_id!)}
                              className="mt-4 inline-flex w-fit max-w-full items-center gap-1.5 rounded-xl bg-[#F3F0EA] px-3 py-1.5 text-xs font-bold text-[#8A6826] transition hover:bg-[#EAE3D3]"
                            >
                              <FileText className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{m.source_filename}</span>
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
                  <div className="cw-card rounded-[26px] p-10 text-center">
                    <p className="text-sm text-slate-500">No files attached to this job yet.</p>
                    <button
                      type="button"
                      onClick={() => onOpenUpload(jobDetail.id)}
                      className="mt-4 inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white"
                    >
                      <Upload className="h-4 w-4 text-[#E0BE74]" />
                      Upload Plans or Specs
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {jobFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onOpenFile(f.id)}
                        className="cw-card cw-card-hover flex items-start justify-between gap-3 rounded-[24px] p-5 text-left"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-base font-bold text-[#0B1628]">
                            {f.filename}
                          </p>
                          {f.description && (
                            <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
                              {f.description}
                            </p>
                          )}
                        </div>
                        <span className="font-mono-num shrink-0 rounded-xl bg-[#0B1628] px-2.5 py-1 text-xs font-bold text-white uppercase">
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
                className="cw-card max-w-3xl space-y-4 rounded-[28px] p-6 sm:p-7"
              >
                <div className="max-w-xs">
                  <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as JobStatus)}
                    className="h-12 w-full rounded-2xl bg-[#F3F0EA] px-4 text-sm font-semibold text-[#0B1628]"
                  >
                    {(Object.keys(JOB_STATUS_META) as JobStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {JOB_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Scope Summary
                  </label>
                  <textarea
                    rows={3}
                    value={editScope}
                    onChange={(e) => setEditScope(e.target.value)}
                    className="w-full rounded-2xl bg-[#F3F0EA] px-4 py-3 text-[15px] text-[#0B1628]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Field Notes &amp; Delivery Log
                  </label>
                  <textarea
                    rows={6}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded-2xl bg-[#F3F0EA] px-4 py-3 text-[15px] leading-relaxed text-[#0B1628]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-700">{notesSavedMsg}</span>
                  <button
                    type="submit"
                    disabled={savingNotes}
                    className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white hover:bg-[#152A4A]"
                  >
                    <Save className="h-4 w-4 text-[#E0BE74]" />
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
    <div className="space-y-6">
      <div className="cw-card flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1628]">
            Job Folders
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Tap any project for its native files, measurements, and field log.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewJob((v) => !v)}
          className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#152A4A]"
        >
          <Plus className="h-4 w-4 text-[#E0BE74]" />
          New Job
        </button>
      </div>

      {showNewJob && (
        <form
          onSubmit={handleCreateJob}
          className="cw-card space-y-4 rounded-[28px] p-6 ring-2 ring-[#C49D4E]/60"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0B1628]">New Job Folder</h2>
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newJob.name}
              onChange={(e) => setNewJob((p) => ({ ...p, name: e.target.value }))}
              placeholder="Job Name (e.g. Doylestown Kitchen & Addition) *"
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium"
            />
            <select
              value={newJob.status}
              onChange={(e) =>
                setNewJob((p) => ({ ...p, status: e.target.value as JobStatus }))
              }
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-semibold"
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
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium"
            />
            <input
              type="text"
              value={newJob.address}
              onChange={(e) => setNewJob((p) => ({ ...p, address: e.target.value }))}
              placeholder="Jobsite Address"
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium"
            />
            <input
              type="text"
              value={newJob.phone}
              onChange={(e) => setNewJob((p) => ({ ...p, phone: e.target.value }))}
              placeholder="Phone"
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium"
            />
            <input
              type="text"
              value={newJob.scope_summary}
              onChange={(e) =>
                setNewJob((p) => ({ ...p, scope_summary: e.target.value }))
              }
              placeholder="Scope summary"
              className="h-12 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-medium"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="rounded-2xl px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingJob}
              className="rounded-2xl bg-[#0B1628] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#152A4A]"
            >
              {creatingJob ? "Creating…" : "Create Job"}
            </button>
          </div>
        </form>
      )}

      {jobs.length === 0 ? (
        <div className="cw-card rounded-[28px] p-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-8 w-8 text-[#C49D4E]" />
          <p className="text-lg font-bold text-[#0B1628]">No jobs yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create your first job folder to organize plans, specs, and measurements.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              onClick={() => onSelectJob(job.id)}
              className="cw-card cw-card-hover group flex cursor-pointer flex-col justify-between rounded-[26px] p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#F3F0EA] px-3 py-1 text-xs font-bold text-[#0B1628]">
                    <span className={`h-2 w-2 rounded-full ${STATUS_DOT[job.status]}`} />
                    {JOB_STATUS_META[job.status]?.label ?? job.status}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#9E7B34]" />
                </div>

                <h3 className="mt-4 text-xl font-extrabold tracking-tight text-[#0B1628] group-hover:text-[#9E7B34]">
                  {job.name}
                </h3>

                {job.address && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9E7B34]" />
                    <span className="truncate">{job.address}</span>
                  </p>
                )}

                {job.scope_summary && (
                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-500">
                    {job.scope_summary}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F0EA] px-3.5 py-2 text-xs font-bold text-[#0B1628]">
                  <FileText className="h-3.5 w-3.5 text-[#9E7B34]" />
                  {job.file_count ?? 0} {(job.file_count ?? 0) === 1 ? "file" : "files"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F0DF] px-3.5 py-2 text-xs font-bold text-[#8A6826]">
                  <Ruler className="h-3.5 w-3.5" />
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
