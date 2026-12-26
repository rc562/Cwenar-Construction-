"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  MessageSquare,
  FileText,
  FolderOpen,
  Calculator,
  Upload,
  Sparkles,
  Trash2,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import { AskBotPanel } from "./AskBotPanel";
import { FilesPanel } from "./FilesPanel";
import { JobsPanel } from "./JobsPanel";
import { CalculatorsPanel } from "./CalculatorsPanel";
import { UploadModal } from "./UploadModal";
import { FileViewerModal } from "./FileViewerModal";
import type { JobRecord, NativeFileRecord } from "@/lib/types";

type TabId = "bot" | "files" | "jobs" | "calculators";

interface OverviewData {
  viewer: {
    label: string;
    kind: "person" | "key";
    simulated: boolean;
  };
  aiEnabled: boolean;
  stats: {
    jobs: number;
    activeJobs: number;
    files: number;
    measurements: number;
    hasSampleData: boolean;
  };
}

export function CwenarHubClient() {
  const [activeTab, setActiveTab] = useState<TabId>("bot");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  // Bot jump context
  const [botJobId, setBotJobId] = useState<string | null>(null);
  const [botPrompt, setBotPrompt] = useState<string | null>(null);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDefaultJobId, setUploadDefaultJobId] = useState<string | null>(null);
  const [uploadInitialFiles, setUploadInitialFiles] = useState<File[]>([]);
  const [viewingFileId, setViewingFileId] = useState<string | null>(null);
  const [clearingSample, setClearingSample] = useState(false);

  const loadWorkspace = useCallback(async () => {
    try {
      const [ovRes, jobsRes] = await Promise.all([
        fetch("/api/overview"),
        fetch("/api/jobs"),
      ]);
      if (ovRes.status === 401 || jobsRes.status === 401) {
        setUnauthorized(true);
        return;
      }
      setUnauthorized(false);
      if (ovRes.ok) {
        setOverview((await ovRes.json()) as OverviewData);
      }
      if (jobsRes.ok) {
        const data = await jobsRes.json();
        setJobs(data.jobs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace, refreshKey]);

  function triggerRefresh() {
    setRefreshKey((k) => k + 1);
  }

  function handleOpenUpload(jobId?: string | null, droppedFiles?: File[]) {
    setUploadDefaultJobId(jobId ?? null);
    setUploadInitialFiles(droppedFiles ?? []);
    setUploadOpen(true);
  }

  function handleAskBotAboutFile(file: NativeFileRecord) {
    setBotJobId(file.job_id ?? "");
    setBotPrompt(`Summarize key measurements and specs from "${file.filename}"`);
    setActiveTab("bot");
  }

  function handleAskBotAboutJob(job: JobRecord) {
    setBotJobId(job.id);
    setBotPrompt(`Summarize measurements, specs, and open field notes for ${job.name}`);
    setActiveTab("bot");
  }

  function handleOpenJobFromBot(jobId: string) {
    setSelectedJobId(jobId);
    setActiveTab("jobs");
  }

  async function handleClearSampleData() {
    if (
      !window.confirm(
        "Remove the starter sample jobs, sample files, and sample measurements? Any real jobs or files you added stay untouched.",
      )
    ) {
      return;
    }
    setClearingSample(true);
    try {
      await fetch("/api/overview", { method: "DELETE" });
      setSelectedJobId(null);
      triggerRefresh();
    } finally {
      setClearingSample(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1628] text-[#FDFCF9]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/cwenar-logo.png"
          alt="Cwenar Construction"
          className="mb-5 h-auto w-44"
        />
        <div className="flex items-center gap-2 text-sm text-[#FDFCF9]/80">
          <Loader2 className="h-4 w-4 animate-spin text-[#C4A055]" />
          Loading Cwenar Field &amp; File Hub…
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1628] p-6 text-[#FDFCF9]">
        <div className="max-w-md rounded-md border border-[#A9873F]/40 bg-[#0F1D33] p-8 text-center shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cwenar-logo.png"
            alt="Cwenar Construction"
            className="mx-auto mb-5 h-auto w-44"
          />
          <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-[#C4A055]" />
          <h1 className="font-display text-3xl">Sign-In Required</h1>
          <p className="mt-2 font-serif-body text-sm leading-relaxed text-[#FDFCF9]/80">
            This private Cwenar Construction hub is protected. Please sign in through the app gate to view jobs, native files, and Ask Cwenar.
          </p>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; shortLabel: string; icon: React.ReactNode; count?: number }> = [
    {
      id: "bot",
      label: "Ask Cwenar Bot",
      shortLabel: "Ask Bot",
      icon: <MessageSquare className="h-4 w-4" />,
    },
    {
      id: "files",
      label: "All Native Files",
      shortLabel: "Files",
      icon: <FileText className="h-4 w-4" />,
      count: overview?.stats.files,
    },
    {
      id: "jobs",
      label: "Jobs & Measurements",
      shortLabel: "Jobs",
      icon: <FolderOpen className="h-4 w-4" />,
      count: overview?.stats.jobs,
    },
    {
      id: "calculators",
      label: "Field Calculators",
      shortLabel: "Calc",
      icon: <Calculator className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F4EE]">
      {/* Branded Cwenar Construction Navy Header */}
      <header className="cw-blueprint-bg border-b-2 border-[#A9873F] text-[#FDFCF9] shadow-md">
        <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab("bot")}
                className="flex items-center gap-3.5 text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/cwenar-logo.png"
                  alt="Cwenar Construction, General Contractor"
                  className="h-auto w-28 sm:w-36"
                />
                <div className="hidden border-l border-[#FDFCF9]/20 pl-4 sm:block">
                  <p className="text-[10.5px] font-bold tracking-[0.22em] text-[#C4A055] uppercase">
                    Field &amp; File Hub
                  </p>
                  <p className="font-serif-body text-sm text-[#FDFCF9]/85">
                    New Hope &amp; Bucks County, PA · Est. 1995
                  </p>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {overview && (
                <div className="hidden items-center gap-4 rounded border border-[#FDFCF9]/15 bg-[#0F1D33]/80 px-3.5 py-1.5 text-xs md:flex">
                  <span>
                    <strong className="text-[#C4A055]">{overview.stats.jobs}</strong>{" "}
                    <span className="text-[#FDFCF9]/75">Jobs</span>
                  </span>
                  <span className="text-[#FDFCF9]/25">|</span>
                  <span>
                    <strong className="text-[#C4A055]">{overview.stats.files}</strong>{" "}
                    <span className="text-[#FDFCF9]/75">Native Files</span>
                  </span>
                  <span className="text-[#FDFCF9]/25">|</span>
                  <span>
                    <strong className="text-[#C4A055]">
                      {overview.stats.measurements}
                    </strong>{" "}
                    <span className="text-[#FDFCF9]/75">Measurements</span>
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleOpenUpload(selectedJobId)}
                className="inline-flex items-center gap-2 rounded bg-[#A9873F] px-4 py-2.5 text-xs font-bold tracking-[0.16em] text-[#0B1628] uppercase transition hover:bg-[#C4A055]"
              >
                <Upload className="h-4 w-4" />
                <span>Upload File</span>
              </button>
            </div>
          </div>

          {/* Primary Navigation Bar */}
          <nav className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#FDFCF9]/12 pt-2.5">
            <div className="grid w-full grid-cols-4 gap-1 sm:flex sm:w-auto sm:items-center sm:gap-2">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded px-1.5 py-2.5 text-[10.5px] font-bold tracking-[0.06em] uppercase transition sm:justify-start sm:gap-2 sm:px-3.5 sm:text-xs sm:tracking-[0.14em] ${
                      active
                        ? "bg-[#FDFCF9] text-[#0F1D33] shadow-sm"
                        : "text-[#FDFCF9]/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className={active ? "text-[#A9873F]" : "text-[#C4A055]"}>
                      {item.icon}
                    </span>
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="truncate sm:hidden">{item.shortLabel}</span>
                    {item.count !== undefined && (
                      <span
                        className={`hidden rounded-full px-1.5 py-0.5 text-[10px] sm:inline-block ${
                          active
                            ? "bg-[#0F1D33] text-[#FDFCF9]"
                            : "bg-white/15 text-[#FDFCF9]"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {overview && (
              <div className="hidden items-center gap-2 text-xs text-[#FDFCF9]/75 lg:flex">
                <Sparkles className="h-3.5 w-3.5 text-[#C4A055]" />
                <span>
                  {overview.aiEnabled ? "GPT AI Active" : "Field Search Active"}
                </span>
                {overview.viewer.label && !overview.viewer.simulated && (
                  <>
                    <span className="text-[#FDFCF9]/25">·</span>
                    <span>{overview.viewer.label}</span>
                  </>
                )}
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Sample Data Notice Banner */}
      {overview?.stats.hasSampleData && (
        <div className="border-b border-[#DED6C3] bg-[#ECE6D8]/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-[#4A4638] sm:px-6">
            <span>
              <strong>Starter Sample Data Loaded:</strong> We pre-loaded 3 sample Bucks County jobs, measurements, and spec files so you and Dad can test Ask Cwenar immediately. Upload your own files anytime or clear the sample items.
            </span>
            <button
              type="button"
              disabled={clearingSample}
              onClick={handleClearSampleData}
              className="inline-flex items-center gap-1 rounded border border-[#CFC6B2] bg-[#FDFCF9] px-2.5 py-1 text-[11px] font-semibold text-[#0F1D33] hover:border-[#0F1D33]"
            >
              <Trash2 className="h-3 w-3 text-[#A9873F]" />
              {clearingSample ? "Clearing…" : "Clear Sample Data"}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === "bot" && (
          <AskBotPanel
            jobs={jobs}
            aiEnabled={overview?.aiEnabled ?? false}
            initialJobId={botJobId}
            initialPrompt={botPrompt}
            onConsumeInitialPrompt={() => setBotPrompt(null)}
            onOpenFile={(id) => setViewingFileId(id)}
            onOpenJob={handleOpenJobFromBot}
          />
        )}

        {activeTab === "files" && (
          <FilesPanel
            jobs={jobs}
            refreshKey={refreshKey}
            onOpenUpload={handleOpenUpload}
            onOpenFile={(id) => setViewingFileId(id)}
            onAskBotAboutFile={handleAskBotAboutFile}
          />
        )}

        {activeTab === "jobs" && (
          <JobsPanel
            jobs={jobs}
            selectedJobId={selectedJobId}
            refreshKey={refreshKey}
            onSelectJob={setSelectedJobId}
            onRefreshAll={triggerRefresh}
            onOpenUpload={(jobId) => handleOpenUpload(jobId)}
            onOpenFile={(id) => setViewingFileId(id)}
            onAskBotAboutJob={handleAskBotAboutJob}
          />
        )}

        {activeTab === "calculators" && (
          <CalculatorsPanel
            jobs={jobs}
            onSavedMeasurement={triggerRefresh}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DED6C3] bg-[#FDFCF9] py-4 text-xs text-[#6B6350]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span className="font-semibold text-[#0F1D33]">
            Cwenar Construction · General Contractor · New Hope, PA
          </span>
          <span>
            Built for the next hundred years ·{" "}
            <a href="tel:+12155006311" className="font-semibold text-[#2E6FB4] hover:underline">
              (215) 500-6311
            </a>
          </span>
        </div>
      </footer>

      {/* Modals */}
      <UploadModal
        open={uploadOpen}
        jobs={jobs}
        defaultJobId={uploadDefaultJobId}
        initialFiles={uploadInitialFiles}
        onClose={() => {
          setUploadOpen(false);
          setUploadInitialFiles([]);
        }}
        onUploaded={() => triggerRefresh()}
      />

      <FileViewerModal
        fileId={viewingFileId}
        jobs={jobs}
        onClose={() => setViewingFileId(null)}
        onUpdated={triggerRefresh}
        onDeleted={triggerRefresh}
        onAskBotAboutFile={handleAskBotAboutFile}
      />
    </div>
  );
}
