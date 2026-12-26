"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  FileText,
  FolderOpen,
  Calculator,
  Upload,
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

  const [loginName, setLoginName] = useState("");
  const [loginPasscode, setLoginPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [botJobId, setBotJobId] = useState<string | null>(null);
  const [botPrompt, setBotPrompt] = useState<string | null>(null);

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
      <div className="cw-hero-surface flex min-h-screen flex-col items-center justify-center p-6 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/cwenar-logo.png"
          alt="Cwenar Construction"
          className="h-auto w-56 drop-shadow-2xl"
        />
        <div className="mt-5 flex items-center gap-2 text-sm font-medium text-white/75">
          <Loader2 className="h-4 w-4 animate-spin text-[#C49D4E]" />
          Opening Field Hub…
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="cw-hero-surface flex min-h-screen items-center justify-center p-5">
        <div className="w-full max-w-md rounded-[28px] bg-white p-8 shadow-2xl">
          <div className="mx-auto mb-6 flex justify-center rounded-2xl bg-[#0B1628] px-6 py-4 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cwenar-logo.png"
              alt="Cwenar Construction"
              className="h-auto w-48"
            />
          </div>

          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1628]">
              Cwenar Field Hub
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Enter your team passcode to access jobs, files &amp; Ask Cwenar.
            </p>
          </div>

          <form onSubmit={handlePasscodeLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="cw-name"
                className="mb-1.5 block text-xs font-bold tracking-wide text-slate-600 uppercase"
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
                className="h-12 w-full rounded-2xl bg-[#F3F0EA] px-4 text-[16px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cw-passcode"
                className="mb-1.5 block text-xs font-bold tracking-wide text-slate-600 uppercase"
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
                  className="h-12 w-full rounded-2xl bg-[#F3F0EA] pr-12 pl-4 text-[16px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#C49D4E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-xl p-2 text-slate-400 hover:text-slate-700"
                >
                  {showPasscode ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn || !loginPasscode}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1628] text-[15px] font-bold text-white shadow-lg shadow-[#0B1628]/20 transition hover:bg-[#152A4A] disabled:opacity-40"
            >
              {loggingIn ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Lock className="h-4 w-4 text-[#C49D4E]" />
              )}
              {loggingIn ? "Unlocking…" : "Unlock Field Hub"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-slate-400">
            Stays unlocked for 30 days. Tap Share →{" "}
            <strong className="text-slate-600">Add to Home Screen</strong> on your phone.
          </p>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: TabId;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: "bot",
      label: "Ask Cwenar",
      shortLabel: "Ask",
      icon: <Sparkles className="h-5 w-5" />,
    },
    {
      id: "files",
      label: "Native Files",
      shortLabel: "Files",
      icon: <FileText className="h-5 w-5" />,
      count: overview?.stats.files,
    },
    {
      id: "jobs",
      label: "Job Folders",
      shortLabel: "Jobs",
      icon: <FolderOpen className="h-5 w-5" />,
      count: overview?.stats.jobs,
    },
    {
      id: "calculators",
      label: "Field Tools",
      shortLabel: "Tools",
      icon: <Calculator className="h-5 w-5" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F0EA] pb-24 sm:pb-6">
      {/* Bold, Seamless Floating Command Header — Zero Divider Lines */}
      <div className="mx-auto w-full max-w-7xl px-3 pt-3 sm:px-6 sm:pt-5">
        <header className="cw-hero-surface rounded-[26px] px-5 py-4 text-white shadow-[0_14px_40px_rgba(11,22,40,0.18)] sm:px-7 sm:py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Large, Proud Cwenar Construction Logo */}
            <button
              type="button"
              onClick={() => setActiveTab("bot")}
              className="flex items-center gap-4 text-left transition hover:opacity-95"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/cwenar-logo.png"
                alt="Cwenar Construction, General Contractor"
                className="h-12 w-auto drop-shadow-[0_4px_14px_rgba(0,0,0,0.35)] sm:h-15"
              />
              <div className="hidden md:block">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F0D69A]">
                  Field &amp; File Hub
                </span>
                <p className="mt-1 text-xs font-medium text-white/65">
                  New Hope &amp; Bucks County, PA
                </p>
              </div>
            </button>

            {/* Primary Upload Button */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenUpload(selectedJobId)}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#D4AE5E] to-[#B8903D] px-5 text-sm font-bold text-[#091324] shadow-lg shadow-[#C49D4E]/25 transition hover:brightness-105 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4 stroke-[2.5]" />
                <span>Upload File</span>
              </button>
            </div>
          </div>

          {/* Large, Tactile Desktop Navigation Tiles */}
          <nav className="mt-5 hidden grid-cols-4 gap-2.5 sm:grid">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition ${
                    active
                      ? "bg-white text-[#0B1628] shadow-lg"
                      : "bg-white/[0.07] text-white/85 hover:bg-white/[0.13] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        active
                          ? "bg-[#F7F0DF] text-[#9E7B34]"
                          : "bg-white/10 text-[#E0BE74]"
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="text-[15px] font-bold tracking-tight">
                      {item.label}
                    </span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        active
                          ? "bg-[#0B1628] text-white"
                          : "bg-white/12 text-white/90"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6 sm:py-7">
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

      {/* Line-Free Subtle Footer */}
      <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
        <span className="font-semibold text-slate-600">
          Cwenar Construction · New Hope, PA ·{" "}
          <a href="tel:+12155006311" className="text-[#0B1628] hover:underline">
            (215) 500-6311
          </a>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInstallHelpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1628] shadow-xs transition hover:bg-[#F8F6F1]"
          >
            <Smartphone className="h-3.5 w-3.5 text-[#B8903D]" />
            Save to Phone
          </button>
          {overview?.stats.hasSampleData && (
            <button
              type="button"
              disabled={clearingSample}
              onClick={handleClearSampleData}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition hover:text-[#0B1628]"
            >
              <Trash2 className="h-3.5 w-3.5 text-[#B8903D]" />
              {clearingSample ? "Clearing…" : "Clear sample data"}
            </button>
          )}
          {overview?.viewer.authMode === "passcode" && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition hover:text-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock
            </button>
          )}
        </div>
      </footer>

      {/* Bold, Easy-to-Tap Mobile Bottom Dock — Floating with Shadow, Zero Hard Line */}
      <nav className="fixed right-3 bottom-3 left-3 z-30 rounded-[24px] bg-[#0B1628]/95 p-1.5 shadow-[0_12px_36px_rgba(11,22,40,0.32)] backdrop-blur-xl sm:hidden">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-[18px] py-2.5 text-xs font-bold transition ${
                  active
                    ? "bg-white text-[#0B1628] shadow-sm"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <span className={active ? "text-[#9E7B34]" : "text-[#E0BE74]"}>
                  {item.icon}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Save to Phone Quick Guide Modal */}
      {installHelpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/50 p-4 backdrop-blur-xs"
          onClick={() => setInstallHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F0DF] text-[#9E7B34]">
                  <Smartphone className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-bold text-[#0B1628]">
                  Add to Home Screen
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInstallHelpOpen(false)}
                aria-label="Close"
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-[#F3F0EA] p-4">
                <p className="text-sm font-bold text-[#0B1628]">iPhone (Safari)</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Tap the <strong>Share</strong> icon at the bottom of Safari, scroll down, and tap{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F0EA] p-4">
                <p className="text-sm font-bold text-[#0B1628]">Android (Chrome)</p>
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
