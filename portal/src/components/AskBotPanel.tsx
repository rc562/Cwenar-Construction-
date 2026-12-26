"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Sparkles,
  Plus,
  Trash2,
  FileText,
  Ruler,
  FolderOpen,
  Calculator,
  BookOpen,
  Mic,
  MicOff,
  Loader2,
  History,
  X,
  ChevronDown,
  ArrowRight,
  Compass,
  Layers,
  Hammer,
} from "lucide-react";
import { RichText } from "./RichText";
import type {
  BotCitation,
  BotMessageRecord,
  BotThreadRecord,
  JobRecord,
} from "@/lib/types";

interface AskBotPanelProps {
  jobs: JobRecord[];
  aiEnabled: boolean;
  initialJobId?: string | null;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onOpenFile: (fileId: string) => void;
  onOpenJob: (jobId: string) => void;
}

const QUICK_ASK_CARDS = [
  {
    title: "Rough Openings",
    subtitle: "Range hood & fridge RO on River Road",
    query: "What is the range hood and fridge rough opening on River Road?",
    icon: Ruler,
    tint: "bg-blue-50 text-blue-700",
  },
  {
    title: "Roof & Siding Takeoff",
    subtitle: "Shingle squares & Hardie siding for Solebury",
    query: "How many squares of shingles and sq ft of siding for the Solebury Cape?",
    icon: Layers,
    tint: "bg-[#F7F0DF] text-[#9E7B34]",
  },
  {
    title: "Footings & Concrete",
    subtitle: "Frost depth & concrete yards for Buckingham",
    query: "What are the footing depth and concrete yards for the Buckingham pavilion?",
    icon: Hammer,
    tint: "bg-emerald-50 text-emerald-700",
  },
  {
    title: "Instant Area + Waste",
    subtitle: "Calculate 18'6\" × 14'4\" with 10% waste",
    query: "Calculate 18'6\" x 14'4\" in sq ft with 10% waste for hardwood",
    icon: Calculator,
    tint: "bg-amber-50 text-amber-800",
  },
  {
    title: "Stair Code Specs",
    subtitle: "IRC riser, tread & headroom minimums",
    query: "What are the IRC stair riser and tread minimums?",
    icon: Compass,
    tint: "bg-slate-100 text-[#0B1628]",
  },
  {
    title: "All Active Jobs",
    subtitle: "Quick summary of current builds & notes",
    query: "Summarize all active jobs and field notes",
    icon: FolderOpen,
    tint: "bg-indigo-50 text-indigo-700",
  },
];

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function AskBotPanel({
  jobs,
  aiEnabled,
  initialJobId,
  initialPrompt,
  onConsumeInitialPrompt,
  onOpenFile,
  onOpenJob,
}: AskBotPanelProps) {
  const [threads, setThreads] = useState<BotThreadRecord[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BotMessageRecord[]>([]);
  const [jobScope, setJobScope] = useState<string>(initialJobId ?? "");
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    if (initialJobId !== undefined && initialJobId !== null) {
      setJobScope(initialJobId);
    }
  }, [initialJobId]);

  useEffect(() => {
    fetch("/api/bot/threads")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.threads)) {
          setThreads(data.threads);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setQuestion(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (!historyOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setHistoryOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyOpen]);

  async function selectThread(threadId: string) {
    setActiveThreadId(threadId);
    setHistoryOpen(false);
    setLoadingThread(true);
    setError("");
    try {
      const res = await fetch(`/api/bot/threads/${encodeURIComponent(threadId)}`);
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages ?? []);
        setJobScope(data.thread?.job_id ?? "");
      }
    } finally {
      setLoadingThread(false);
    }
  }

  function startNewThread() {
    setActiveThreadId(null);
    setMessages([]);
    setError("");
    setHistoryOpen(false);
  }

  async function deleteThread(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    await fetch(`/api/bot/threads/${encodeURIComponent(id)}`, { method: "DELETE" });
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) {
      startNewThread();
    }
  }

  function toggleVoice() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function sendQuestion(promptText?: string) {
    const q = (promptText ?? question).trim();
    if (!q || sending) return;
    setSending(true);
    setError("");
    setQuestion("");

    const optimisticUser: BotMessageRecord = {
      id: `temp-${Date.now()}`,
      thread_id: activeThreadId ?? "pending",
      role: "user",
      content: q,
      citations: [],
      engine: "smart-search",
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch("/api/bot/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: q,
          threadId: activeThreadId,
          jobId: jobScope || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not answer question");
      }

      const returnedThread = data.thread as BotThreadRecord;
      setActiveThreadId(returnedThread.id);
      setThreads((prev) => {
        const without = prev.filter((t) => t.id !== returnedThread.id);
        return [returnedThread, ...without];
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage as BotMessageRecord,
        data.assistantMessage as BotMessageRecord,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setQuestion(q);
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSending(false);
    }
  }

  function renderCitation(c: BotCitation, idx: number) {
    const icon =
      c.kind === "file" ? (
        <FileText className="h-4 w-4 text-[#9E7B34]" />
      ) : c.kind === "measurement" ? (
        <Ruler className="h-4 w-4 text-blue-600" />
      ) : c.kind === "job" ? (
        <FolderOpen className="h-4 w-4 text-[#0B1628]" />
      ) : c.kind === "calculator" ? (
        <Calculator className="h-4 w-4 text-emerald-600" />
      ) : (
        <BookOpen className="h-4 w-4 text-slate-500" />
      );

    const clickable =
      (c.kind === "file" && c.id) ||
      ((c.kind === "job" || c.kind === "measurement") && c.jobId);

    return (
      <button
        key={`${c.kind}-${c.id ?? idx}-${idx}`}
        type="button"
        disabled={!clickable}
        onClick={() => {
          if (c.kind === "file" && c.id) {
            onOpenFile(c.id);
          } else if (c.jobId) {
            onOpenJob(c.jobId);
          }
        }}
        className={`inline-flex max-w-full items-center gap-2 rounded-2xl bg-[#F3F0EA] px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] transition ${
          clickable ? "cursor-pointer hover:bg-[#EAE3D3]" : "cursor-default"
        }`}
      >
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{c.title}</span>
      </button>
    );
  }

  const hasMessages = messages.length > 0;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="cw-card inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#0B1628] transition hover:bg-[#F8F6F1]"
          >
            <History className="h-4 w-4 text-[#9E7B34]" />
            <span>Past Questions</span>
            {threads.length > 0 && (
              <span className="font-mono-num rounded-full bg-[#0B1628] px-2 py-0.5 text-xs font-bold text-white">
                {threads.length}
              </span>
            )}
          </button>

          {hasMessages && (
            <button
              type="button"
              onClick={startNewThread}
              className="cw-card inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#0B1628] transition hover:bg-[#F8F6F1]"
            >
              <Plus className="h-4 w-4 text-[#9E7B34]" />
              New Question
            </button>
          )}
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-xs">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {aiEnabled ? "GPT AI Assistant Ready" : "Live Field Search Ready"}
        </span>
      </div>

      {loadingThread ? (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#C49D4E]" />
          Loading conversation…
        </div>
      ) : !hasMessages ? (
        <div className="space-y-6">
          {/* Commanding Prompt Composer Card */}
          <div className="cw-card rounded-[28px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1628] sm:text-3xl">
                  Ask Cwenar anything on the job
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Pull measurements, check rough openings, search plans &amp; specs, or run field math in seconds.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion();
              }}
              className="mt-5 rounded-3xl bg-[#F3F0EA] p-2.5 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#C49D4E]"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Type or speak a question — e.g. 'What's the kitchen island size on River Road?'"
                className="w-full bg-transparent px-4 py-3 text-[17px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5 px-2 pb-1">
                <div className="relative inline-flex min-w-0 items-center">
                  <FolderOpen className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#9E7B34]" />
                  <select
                    aria-label="Search scope"
                    value={jobScope}
                    onChange={(e) => setJobScope(e.target.value)}
                    className="h-11 max-w-[230px] appearance-none truncate rounded-2xl bg-white pr-9 pl-10 text-sm font-semibold text-[#0B1628] shadow-xs transition hover:bg-[#FAF8F4] focus:outline-none sm:max-w-[300px]"
                  >
                    <option value="">All Jobs &amp; Files</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
                </div>

                <div className="flex items-center gap-2">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      title={listening ? "Stop voice input" : "Speak question"}
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-xs transition ${
                        listening
                          ? "bg-red-500 text-white"
                          : "bg-white text-[#0B1628] hover:bg-[#FAF8F4]"
                      }`}
                    >
                      {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={sending || !question.trim()}
                    className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-sm font-bold text-white shadow-md transition hover:bg-[#152A4A] disabled:opacity-35"
                  >
                    <span>Ask</span>
                    <ArrowUp className="h-4 w-4 text-[#E0BE74]" />
                  </button>
                </div>
              </div>
            </form>

            {error && (
              <p className="mt-3 rounded-2xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
          </div>

          {/* Big, Tappable Quick-Ask Action Cards */}
          <div>
            <h2 className="mb-3 px-1 text-sm font-bold tracking-wide text-slate-500 uppercase">
              Quick Prompts
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {QUICK_ASK_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => sendQuestion(card.query)}
                    className="cw-card cw-card-hover group flex items-start gap-4 rounded-[24px] p-5 text-left"
                  >
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.tint}`}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[15.5px] font-bold text-[#0B1628] group-hover:text-[#9E7B34]">
                          {card.title}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#9E7B34]" />
                      </div>
                      <p className="mt-1 text-sm leading-snug text-slate-500">
                        {card.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Jobs Quick-Jump Strip */}
          {jobs.length > 0 && (
            <div>
              <h2 className="mb-3 px-1 text-sm font-bold tracking-wide text-slate-500 uppercase">
                Jump Into a Job
              </h2>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {jobs.slice(0, 3).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => onOpenJob(job.id)}
                    className="cw-card cw-card-hover group flex flex-col justify-between rounded-[24px] p-5 text-left"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F0EA] px-3 py-1 text-xs font-bold text-[#0B1628] capitalize">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          {job.status.replace("_", " ")}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0B1628]" />
                      </div>
                      <h3 className="mt-3 text-base font-bold text-[#0B1628]">
                        {job.name}
                      </h3>
                      {job.address && (
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {job.address}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <span className="rounded-xl bg-[#F3F0EA] px-3 py-1.5 text-xs font-bold text-[#0B1628]">
                        {job.file_count ?? 0} {(job.file_count ?? 0) === 1 ? "file" : "files"}
                      </span>
                      <span className="rounded-xl bg-[#F7F0DF] px-3 py-1.5 text-xs font-bold text-[#8A6826]">
                        {job.measurement_count ?? 0}{" "}
                        {(job.measurement_count ?? 0) === 1 ? "spec" : "specs"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mx-auto max-w-4xl">
          <div className="space-y-5 pb-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user" ? "flex justify-end" : "flex justify-start"
                }
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] break-words rounded-[24px] rounded-br-md bg-[#0B1628] px-5 py-3.5 text-[16px] font-medium leading-relaxed text-white shadow-md">
                    {msg.content}
                  </div>
                ) : (
                  <div className="cw-card min-w-0 w-full rounded-[26px] p-6">
                    <div className="mb-3 flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F7F0DF] text-[#9E7B34]">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-bold text-[#0B1628]">
                        Cwenar Assistant
                      </span>
                    </div>

                    <div className="min-w-0 break-words">
                      <RichText text={msg.content} />
                    </div>

                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {msg.citations.map((c, idx) => renderCitation(c, idx))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="cw-card inline-flex items-center gap-2.5 rounded-2xl px-5 py-3.5 text-sm font-semibold text-[#0B1628]">
                <Loader2 className="h-4 w-4 animate-spin text-[#C49D4E]" />
                Searching jobs &amp; files…
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Sticky Bottom Follow-Up Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="cw-card sticky bottom-24 z-20 rounded-[24px] p-2.5 sm:bottom-5"
          >
            {error && (
              <p className="mb-2 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
            <div className="flex items-center gap-2">
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={listening ? "Stop voice input" : "Speak question"}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition ${
                    listening
                      ? "bg-red-500 text-white"
                      : "bg-[#F3F0EA] text-[#0B1628] hover:bg-[#EAE3D3]"
                  }`}
                >
                  {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
              )}
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a follow-up question…"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[16px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !question.trim()}
                aria-label="Send follow-up"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B1628] text-white shadow-sm transition hover:bg-[#152A4A] disabled:opacity-35"
              >
                <ArrowUp className="h-5 w-5 text-[#E0BE74]" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Slide-Over History Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-[#0B1628]/45 backdrop-blur-xs"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-bold text-[#0B1628]">Past Questions</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={startNewThread}
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1628] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#152A4A]"
            >
              <Plus className="h-4 w-4 text-[#E0BE74]" />
              New Question
            </button>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {threads.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  Your saved Q&amp;As appear here automatically.
                </p>
              ) : (
                threads.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => selectThread(t.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm transition ${
                      activeThreadId === t.id
                        ? "bg-[#F3F0EA] font-bold text-[#0B1628]"
                        : "text-slate-600 hover:bg-[#FAF8F4] hover:text-[#0B1628]"
                    }`}
                  >
                    <span className="truncate">{t.title}</span>
                    <button
                      type="button"
                      onClick={(e) => deleteThread(t.id, e)}
                      aria-label="Delete thread"
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
