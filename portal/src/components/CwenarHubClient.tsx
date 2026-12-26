"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  FileText,
  FolderOpen,
  Calculator,
  Plus,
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

  const [botJobId, setBotJobId] = useState<string | null>(null);
  const [botPrompt, setBotPrompt] = useState<string | null>(null);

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
        "Remove the starter sample jobs, files, and measurements? Anything you added stays untouched.",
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6]">
        <div className="rounded-2xl bg-[#0B1628] px-5 py-3 shadow-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cwenar-logo.png"
            alt="Cwenar Construction"
            className="h-auto w-36"
          />
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B8934A]" />
          Loading Field Hub…
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-5 w-fit rounded-2xl bg-[#0B1628] px-4 py-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cwenar-logo.png"
              alt="Cwenar Construction"
              className="h-auto w-36"
            />
          </div>
          <ShieldAlert className="mx-auto mb-2.5 h-7 w-7 text-[#B8934A]" />
          <h1 className="text-xl font-bold text-[#0B1628]">Sign-In Required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            This private Cwenar Construction workspace requires sign-in to view jobs, files, and Ask Cwenar.
          </p>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: "bot", label: "Ask", icon: <Sparkles className="h-4 w-4" /> },
    {
      id: "files",
      label: "Files",
      icon: <FileText className="h-4 w-4" />,
      count: overview?.stats.files,
    },
    {
      id: "jobs",
      label: "Jobs",
      icon: <FolderOpen className="h-4 w-4" />,
      count: overview?.stats.jobs,
    },
    { id: "calculators", label: "Tools", icon: <Calculator className="h-4 w-4" /> },
  ];

  return (
    <div className="cw-ambient flex min-h-screen flex-col pb-20 sm:pb-0">
      {/* Sleek Single-Row Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#FAF9F6]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab("bot")}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex items-center rounded-xl bg-[#0B1628] px-3 py-1 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/cwenar-logo.png"
                alt="Cwenar Construction"
                className="h-8 w-auto sm:h-9"
              />
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-bold tracking-tight text-[#0B1628]">
                Cwenar Construction
              </span>
              <span className="block text-[11px] font-medium text-slate-400">
                Field Hub
              </span>
            </span>
          </button>

          {/* Desktop Center Floating Pill Navigation */}
          <nav className="hidden items-center gap-1 rounded-full bg-[#ECEAE4]/80 p-1 sm:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-[#0B1628] shadow-xs"
                      : "text-slate-600 hover:text-[#0B1628]"
                  }`}
                >
                  <span className={active ? "text-[#B8934A]" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Action */}
          <button
            type="button"
            onClick={() => handleOpenUpload(selectedJobId)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1628] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#162B4D]"
          >
            <Plus className="h-3.5 w-3.5 text-[#C9A456]" />
            <span>Upload</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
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

      {/* Subtle Minimal Footer with Sample Data Pill */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-400 sm:px-6">
        <span>Cwenar Construction · New Hope, PA</span>
        <div className="flex items-center gap-3">
          {overview?.stats.hasSampleData && (
            <button
              type="button"
              disabled={clearingSample}
              onClick={handleClearSampleData}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80 transition hover:text-[#0B1628]"
            >
              <Trash2 className="h-3 w-3 text-[#B8934A]" />
              {clearingSample ? "Clearing…" : "Clear sample data"}
            </button>
          )}
          <a href="tel:+12155006311" className="hover:text-slate-600">
            (215) 500-6311
          </a>
        </div>
      </footer>

      {/* Native-Style Mobile Bottom Tab Bar */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200/80 bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:hidden">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? "text-[#0B1628]" : "text-slate-400"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? "bg-[#F7F1E3] text-[#8A6B2D]" : ""
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
