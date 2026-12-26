"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  FileText,
  FolderOpen,
  Calculator,
  Plus,
  Trash2,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  Smartphone,
  X,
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
    kind: "person" | "key" | "passcode";
    authMode: "cursor" | "passcode";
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

  // Passcode login state
  const [loginName, setLoginName] = useState("");
  const [loginPasscode, setLoginPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Bot jump context
  const [botJobId, setBotJobId] = useState<string | null>(null);
  const [botPrompt, setBotPrompt] = useState<string | null>(null);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDefaultJobId, setUploadDefaultJobId] = useState<string | null>(null);
  const [uploadInitialFiles, setUploadInitialFiles] = useState<File[]>([]);
  const [viewingFileId, setViewingFileId] = useState<string | null>(null);
  const [clearingSample, setClearingSample] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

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

  async function handlePasscodeLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!loginPasscode.trim() || loggingIn) return;
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: loginName.trim(),
          passcode: loginPasscode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Could not unlock Field Hub.");
        return;
      }
      setLoginPasscode("");
      setUnauthorized(false);
      setLoading(true);
      triggerRefresh();
    } catch {
      setLoginError("Connection error. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setOverview(null);
    setJobs([]);
    setUnauthorized(true);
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
      <div className="cw-ambient flex min-h-screen items-center justify-center bg-[#FAF9F6] p-5">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_14px_45px_rgba(11,22,40,0.08)]">
          <div className="mx-auto mb-5 w-fit rounded-2xl bg-[#0B1628] px-5 py-2.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cwenar-logo.png"
              alt="Cwenar Construction"
              className="h-auto w-36"
            />
          </div>

          <div className="text-center">
            <h1 className="text-xl font-bold tracking-tight text-[#0B1628]">
              Cwenar Field Hub
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Enter your team passcode to open jobs, files &amp; Ask Cwenar.
            </p>
          </div>

          <form onSubmit={handlePasscodeLogin} className="mt-6 space-y-3.5">
            <div>
              <label
                htmlFor="cw-name"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                Your Name (optional)
              </label>
              <input
                id="cw-name"
                type="text"
                autoComplete="name"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                placeholder="e.g. Dad or Bob"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#FAF9F6] px-3.5 text-[16px] text-[#0B1628] placeholder:text-slate-400 focus:border-[#B8934A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cw-passcode"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                Team Passcode
              </label>
              <div className="relative">
                <input
                  id="cw-passcode"
                  type={showPasscode ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={loginPasscode}
                  onChange={(e) => setLoginPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#FAF9F6] pr-11 pl-3.5 text-[16px] text-[#0B1628] placeholder:text-slate-400 focus:border-[#B8934A] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700"
                >
                  {showPasscode ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn || !loginPasscode}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0B1628] text-sm font-semibold text-white shadow-sm transition hover:bg-[#162B4D] disabled:opacity-40"
            >
              {loggingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4 text-[#C9A456]" />
              )}
              {loggingIn ? "Unlocking…" : "Unlock Field Hub"}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
            Stays unlocked for 30 days on your phone. Tap Share →{" "}
            <strong className="text-slate-500">Add to Home Screen</strong> to keep it like an app.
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

      {/* Minimal Footer */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-400 sm:px-6">
        <span>Cwenar Construction · New Hope, PA</span>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInstallHelpOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80 transition hover:text-[#0B1628]"
          >
            <Smartphone className="h-3 w-3 text-[#B8934A]" />
            Save to Phone
          </button>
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
          {overview?.viewer.authMode === "passcode" && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80 transition hover:text-red-600"
            >
              <LogOut className="h-3 w-3" />
              Lock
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

      {/* Save to Home Screen Quick Guide Modal */}
      {installHelpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/45 p-4 backdrop-blur-xs"
          onClick={() => setInstallHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/80"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-[#B8934A]" />
                <h2 className="text-base font-bold text-[#0B1628]">
                  Add Cwenar Hub to Phone
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInstallHelpOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-[#FAF9F6] p-3.5">
                <p className="text-xs font-bold text-[#0B1628]">iPhone (Safari)</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Tap the <strong>Share</strong> icon at the bottom of Safari, scroll down, and tap{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] p-3.5">
                <p className="text-xs font-bold text-[#0B1628]">Android (Chrome)</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Tap the <strong>⋮ menu</strong> in the top right and choose{" "}
                  <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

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
