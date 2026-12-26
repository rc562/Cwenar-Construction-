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

  // Selected job workspace state
  const [jobDetail, setJobDetail] = useState<JobRecord | null>(null);
  const [jobFiles, setJobFiles] = useState<NativeFileRecord[]>([]);
  const [jobMeasurements, setJobMeasurements] = useState<MeasurementRecord[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<"measurements" | "files" | "notes">("measurements");

  // Add/Edit Measurement form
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

  // Editable job notes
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
        setNotesSavedMsg("Saved — Ask Cwenar bot updated.");
        onRefreshAll();
      }
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleDeleteJob(job: JobRecord) {
    if (!window.confirm(`Delete job "${job.name}" and its measurements? (Files remain in Company Files)`)) {
      return;
    }
    await fetch(`/api/jobs/${encodeURIComponent(job.id)}`, { method: "DELETE" });
    onSelectJob(null);
    onRefreshAll();
  }

  // DETAIL VIEW FOR A SELECTED JOB
  if (selectedJobId) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectJob(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.16em] text-[#0F1D33] uppercase hover:text-[#A9873F]"
          >
            <ArrowLeft className="h-4 w-4" />
            All Jobs
          </button>

          {jobDetail && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenUpload(jobDetail.id)}
                className="inline-flex items-center gap-1.5 rounded border border-[#CFC6B2] bg-white px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#0F1D33] uppercase hover:border-[#0F1D33]"
              >
                <Upload className="h-3.5 w-3.5 text-[#A9873F]" />
                Upload File to Job
              </button>
              <button
                type="button"
                onClick={() => onAskBotAboutJob(jobDetail)}
                className="inline-flex items-center gap-1.5 rounded bg-[#A9873F] px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask Bot About This Job
              </button>
            </div>
          )}
        </div>

        {loadingDetail || !jobDetail ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A5546]">
            <Loader2 className="h-5 w-5 animate-spin text-[#A9873F]" />
            Loading job folder…
          </div>
        ) : (
          <div className="overflow-hidden rounded-md border border-[#DED6C3] bg-[#FDFCF9] shadow-sm">
            {/* Job Header */}
            <div className="border-b border-[#ECE6D8] bg-[#0F1D33] px-6 py-5 text-[#FDFCF9]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${
                        JOB_STATUS_META[jobDetail.status]?.badgeClass ?? ""
                      }`}
                    >
                      {JOB_STATUS_META[jobDetail.status]?.label ?? jobDetail.status}
                    </span>
                    {jobDetail.is_sample && (
                      <span className="rounded border border-[#C4A055]/40 bg-[#C4A055]/15 px-2 py-0.5 text-[11px] font-semibold text-[#C4A055]">
                        Sample Job
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-3xl leading-tight">
                    {jobDetail.name}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#FDFCF9]/80">
                    {jobDetail.client_name && <span>{jobDetail.client_name}</span>}
                    {jobDetail.address && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#C4A055]" />
                        {jobDetail.address}
                      </span>
                    )}
                    {jobDetail.phone && (
                      <a
                        href={`tel:${jobDetail.phone.replace(/[^+\d]/g, "")}`}
                        className="inline-flex items-center gap-1.5 hover:text-[#C4A055]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#C4A055]" />
                        {jobDetail.phone}
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteJob(jobDetail)}
                  className="inline-flex items-center gap-1 rounded border border-white/20 px-3 py-1.5 text-xs text-white/75 hover:border-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Job
                </button>
              </div>
              {jobDetail.scope_summary && (
                <p className="mt-3 max-w-4xl font-serif-body text-[15px] leading-relaxed text-[#FDFCF9]/85">
                  {jobDetail.scope_summary}
                </p>
              )}
            </div>

            {/* Sub-tabs */}
            <div className="flex border-b border-[#ECE6D8] bg-[#F7F4EE] px-5">
              <button
                type="button"
                onClick={() => setDetailTab("measurements")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3.5 text-xs font-bold tracking-[0.14em] uppercase ${
                  detailTab === "measurements"
                    ? "border-[#A9873F] text-[#0F1D33]"
                    : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
                }`}
              >
                <Ruler className="h-4 w-4" />
                Measurements &amp; Specs ({jobMeasurements.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("files")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3.5 text-xs font-bold tracking-[0.14em] uppercase ${
                  detailTab === "files"
                    ? "border-[#A9873F] text-[#0F1D33]"
                    : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
                }`}
              >
                <FileText className="h-4 w-4" />
                Native Files ({jobFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("notes")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3.5 text-xs font-bold tracking-[0.14em] uppercase ${
                  detailTab === "notes"
                    ? "border-[#A9873F] text-[#0F1D33]"
                    : "border-transparent text-[#6B6350] hover:text-[#0F1D33]"
                }`}
              >
                Field Notes &amp; Status
              </button>
            </div>

            <div className="p-6">
              {detailTab === "measurements" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-[#5A5546]">
                      Every measurement logged here is instantly searchable by Dad in <strong>Ask Cwenar</strong>.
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
                      className="inline-flex items-center gap-1.5 rounded bg-[#0F1D33] px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#FDFCF9] uppercase hover:bg-[#16305B]"
                    >
                      <Plus className="h-4 w-4 text-[#C4A055]" />
                      Add Measurement
                    </button>
                  </div>

                  {showMeasForm && (
                    <form
                      onSubmit={handleSaveMeasurement}
                      className="space-y-3 rounded-md border border-[#A9873F] bg-[#F7F4EE] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold tracking-[0.16em] text-[#0F1D33] uppercase">
                          {editingMeasId ? "Edit Measurement" : "New Field Measurement"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowMeasForm(false)}
                          className="text-[#6B6350] hover:text-[#0F1D33]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <input
                          type="text"
                          placeholder="Room / Area (e.g. Kitchen)"
                          value={measForm.area}
                          onChange={(e) =>
                            setMeasForm((p) => ({ ...p, area: e.target.value }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm text-[#0F1D33]"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Item / Spec (e.g. Island Length)*"
                          value={measForm.label}
                          onChange={(e) =>
                            setMeasForm((p) => ({ ...p, label: e.target.value }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm text-[#0F1D33]"
                        />
                        <select
                          value={measForm.category}
                          onChange={(e) =>
                            setMeasForm((p) => ({
                              ...p,
                              category: e.target.value as MeasurementCategory,
                            }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm text-[#0F1D33]"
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
                          onChange={(e) =>
                            setMeasForm((p) => ({ ...p, value: e.target.value }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm font-semibold text-[#0F1D33]"
                        />
                        <input
                          type="text"
                          placeholder="Unit (in, ft, sq ft, cu yd…)"
                          value={measForm.unit}
                          onChange={(e) =>
                            setMeasForm((p) => ({ ...p, unit: e.target.value }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm text-[#0F1D33]"
                        />
                        <input
                          type="text"
                          placeholder="Notes (e.g. 8-in duct east wall)"
                          value={measForm.notes}
                          onChange={(e) =>
                            setMeasForm((p) => ({ ...p, notes: e.target.value }))
                          }
                          className="rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm text-[#0F1D33]"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingMeas}
                          className="inline-flex items-center gap-1.5 rounded bg-[#A9873F] px-5 py-2 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {savingMeas ? "Saving…" : "Save Measurement"}
                        </button>
                      </div>
                    </form>
                  )}

                  {jobMeasurements.length === 0 ? (
                    <p className="rounded border border-[#ECE6D8] bg-[#F7F4EE] p-8 text-center text-sm text-[#5A5546]">
                      No measurements recorded for this job yet. Add dimensions, rough openings, or takeoffs above.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded border border-[#DED6C3]">
                      <table className="min-w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b-2 border-[#0F1D33] bg-[#F7F4EE] text-[11px] font-bold tracking-[0.14em] text-[#0F1D33] uppercase">
                            <th className="px-4 py-3">Area</th>
                            <th className="px-4 py-3">Measurement / Spec</th>
                            <th className="px-4 py-3">Value</th>
                            <th className="px-4 py-3">Notes</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {jobMeasurements.map((m) => (
                            <tr
                              key={m.id}
                              className="border-b border-[#ECE6D8] bg-white hover:bg-[#F7F4EE]/50"
                            >
                              <td className="px-4 py-3 font-medium text-[#5A5546]">
                                {m.area || "General"}
                              </td>
                              <td className="px-4 py-3 font-semibold text-[#0F1D33]">
                                {m.label}
                                <span className="ml-2 rounded bg-[#F7F4EE] px-1.5 py-0.5 text-[10.5px] font-normal text-[#6B6350]">
                                  {MEASUREMENT_CATEGORY_META[m.category]?.label ?? m.category}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-bold text-[#0F1D33]">
                                {m.value}
                                {m.unit &&
                                  !m.value.toLowerCase().includes(m.unit.toLowerCase()) &&
                                  !((m.unit === "in" || m.unit === "in/ft") && (m.value.includes('"') || m.value.includes("'"))) && (
                                    <span className="ml-1 font-normal text-[#5A5546]">
                                      {m.unit}
                                    </span>
                                  )}
                              </td>
                              <td className="px-4 py-3 text-[#4A4638]">
                                <div>{m.notes || "—"}</div>
                                {m.source_file_id && m.source_filename && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenFile(m.source_file_id!)}
                                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#2E6FB4] hover:underline"
                                  >
                                    <FileText className="h-3 w-3" />
                                    {m.source_filename}
                                  </button>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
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
                                  className="mr-2 rounded p-1.5 text-[#5A5546] hover:bg-[#ECE6D8] hover:text-[#0F1D33]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMeasurement(m.id)}
                                  aria-label="Delete measurement"
                                  className="rounded p-1.5 text-[#5A5546] hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {detailTab === "files" && (
                <div className="space-y-3">
                  {jobFiles.length === 0 ? (
                    <div className="rounded border border-[#ECE6D8] bg-[#F7F4EE] p-8 text-center">
                      <p className="text-sm text-[#5A5546]">
                        No native files attached to this job yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenUpload(jobDetail.id)}
                        className="mt-3 inline-flex items-center gap-2 rounded bg-[#A9873F] px-4 py-2 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase"
                      >
                        <Upload className="h-3.5 w-3.5" />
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
                          className="flex items-start justify-between gap-3 rounded border border-[#DED6C3] bg-white p-4 text-left transition hover:border-[#A9873F]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0F1D33]">
                              {f.filename}
                            </p>
                            {f.description && (
                              <p className="mt-1 line-clamp-2 text-xs text-[#5A5546]">
                                {f.description}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded bg-[#0F1D33] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                            {f.original_ext || "FILE"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === "notes" && (
                <form onSubmit={handleSaveJobNotes} className="max-w-3xl space-y-4">
                  <div className="max-w-xs">
                    <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                      Job Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as JobStatus)}
                      className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-sm text-[#0F1D33]"
                    >
                      {(Object.keys(JOB_STATUS_META) as JobStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {JOB_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                      Scope Summary
                    </label>
                    <textarea
                      rows={3}
                      value={editScope}
                      onChange={(e) => setEditScope(e.target.value)}
                      className="w-full rounded border border-[#CFC6B2] bg-white px-3.5 py-2.5 text-[15px] text-[#0F1D33]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                      Field Notes &amp; Delivery Log (Bot searches this automatically)
                    </label>
                    <textarea
                      rows={7}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full rounded border border-[#CFC6B2] bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-[#0F1D33]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-emerald-800">
                      {notesSavedMsg}
                    </span>
                    <button
                      type="submit"
                      disabled={savingNotes}
                      className="inline-flex items-center gap-2 rounded bg-[#A9873F] px-5 py-2.5 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
                    >
                      <Save className="h-4 w-4" />
                      {savingNotes ? "Saving…" : "Save Field Notes"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // JOB DIRECTORY VIEW
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] text-[#A9873F] uppercase">
            Project Folders
          </p>
          <h2 className="font-display text-3xl text-[#0F1D33]">
            Jobs &amp; Field Measurements
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowNewJob((v) => !v)}
          className="inline-flex items-center gap-2 rounded bg-[#0F1D33] px-5 py-3 text-xs font-bold tracking-[0.16em] text-[#FDFCF9] uppercase hover:bg-[#16305B]"
        >
          <Plus className="h-4 w-4 text-[#C4A055]" />
          New Job Folder
        </button>
      </div>

      {showNewJob && (
        <form
          onSubmit={handleCreateJob}
          className="space-y-4 rounded-md border border-[#A9873F] bg-[#FDFCF9] p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl text-[#0F1D33]">Create New Job</h3>
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="text-[#6B6350] hover:text-[#0F1D33]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Job Name *
              </label>
              <input
                type="text"
                required
                value={newJob.name}
                onChange={(e) => setNewJob((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Doylestown Kitchen & Addition"
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Status
              </label>
              <select
                value={newJob.status}
                onChange={(e) =>
                  setNewJob((p) => ({ ...p, status: e.target.value as JobStatus }))
                }
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              >
                {(Object.keys(JOB_STATUS_META) as JobStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {JOB_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Client Name
              </label>
              <input
                type="text"
                value={newJob.client_name}
                onChange={(e) =>
                  setNewJob((p) => ({ ...p, client_name: e.target.value }))
                }
                placeholder="Homeowner or architect name"
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Jobsite Address
              </label>
              <input
                type="text"
                value={newJob.address}
                onChange={(e) =>
                  setNewJob((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Street, Town, PA"
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Phone
              </label>
              <input
                type="text"
                value={newJob.phone}
                onChange={(e) => setNewJob((p) => ({ ...p, phone: e.target.value }))}
                placeholder="(215) 555-0100"
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[#5A5546] uppercase">
                Scope Summary
              </label>
              <input
                type="text"
                value={newJob.scope_summary}
                onChange={(e) =>
                  setNewJob((p) => ({ ...p, scope_summary: e.target.value }))
                }
                placeholder="Brief description of the build or remodel"
                className="w-full rounded border border-[#CFC6B2] bg-white px-3 py-2.5 text-[15px]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewJob(false)}
              className="rounded border border-[#CFC6B2] bg-white px-4 py-2 text-xs font-bold tracking-[0.14em] uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingJob}
              className="rounded bg-[#A9873F] px-6 py-2 text-xs font-bold tracking-[0.14em] text-[#0B1628] uppercase hover:bg-[#C4A055]"
            >
              {creatingJob ? "Creating…" : "Create Job"}
            </button>
          </div>
        </form>
      )}

      {jobs.length === 0 ? (
        <div className="rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-10 text-center">
          <FolderOpen className="mx-auto mb-2.5 h-8 w-8 text-[#A9873F]" />
          <p className="font-display text-2xl text-[#0F1D33]">No job folders yet</p>
          <p className="mt-1 text-sm text-[#5A5546]">
            Create your first job folder to organize plans, specs, and measurements.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              onClick={() => onSelectJob(job.id)}
              className="flex cursor-pointer flex-col justify-between rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-5 transition hover:border-[#A9873F] hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-[10.5px] font-bold tracking-wider uppercase ${
                      JOB_STATUS_META[job.status]?.badgeClass ?? ""
                    }`}
                  >
                    {JOB_STATUS_META[job.status]?.label ?? job.status}
                  </span>
                  {job.is_sample && (
                    <span className="rounded bg-[#F7F4EE] px-2 py-0.5 text-[10.5px] font-medium text-[#6B6350]">
                      Sample
                    </span>
                  )}
                </div>

                <h3 className="mt-3 font-display text-2xl leading-snug text-[#0F1D33]">
                  {job.name}
                </h3>

                {job.address && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#6B6350]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A9873F]" />
                    <span className="truncate">{job.address}</span>
                  </p>
                )}

                {job.scope_summary && (
                  <p className="mt-3 line-clamp-3 font-serif-body text-sm leading-relaxed text-[#4A4638]">
                    {job.scope_summary}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#ECE6D8] pt-3 text-xs font-semibold text-[#0F1D33]">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#A9873F]" />
                  {job.file_count ?? 0} files
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ruler className="h-3.5 w-3.5 text-[#2E6FB4]" />
                  {job.measurement_count ?? 0} measurements
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
