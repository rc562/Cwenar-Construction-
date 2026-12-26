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

const STARTER_PROMPTS = [
  {
    label: "River Road hood & fridge RO",
    query: "What is the range hood and fridge rough opening on River Road?",
  },
  {
    label: "Solebury roof & siding takeoff",
    query: "How many squares of shingles and sq ft of siding for the Solebury Cape?",
  },
  {
    label: "Buckingham footing depth",
    query: "What are the footing depth and concrete yards for the Buckingham pavilion?",
  },
  {
    label: "18'6\" × 14'4\" + 10% waste",
    query: "Calculate 18'6\" x 14'4\" in sq ft with 10% waste for hardwood",
  },
  {
    label: "IRC stair code specs",
    query: "What are the IRC stair riser and tread minimums?",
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
        <FileText className="h-3.5 w-3.5 text-[#B8934A]" />
      ) : c.kind === "measurement" ? (
        <Ruler className="h-3.5 w-3.5 text-blue-600" />
      ) : c.kind === "job" ? (
        <FolderOpen className="h-3.5 w-3.5 text-[#0B1628]" />
      ) : c.kind === "calculator" ? (
        <Calculator className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <BookOpen className="h-3.5 w-3.5 text-slate-500" />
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
        className={`inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-left text-xs transition ${
          clickable
            ? "cursor-pointer hover:border-[#B8934A] hover:bg-[#FAF7F0]"
            : "cursor-default"
        }`}
      >
        <span className="shrink-0">{icon}</span>
        <span className="truncate font-medium text-[#0B1628]">{c.title}</span>
      </button>
    );
  }

  const hasMessages = messages.length > 0;

  return (
    <div className="relative mx-auto flex min-w-0 max-w-3xl flex-col">
      {/* Minimal Top Utility Row */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:text-[#0B1628]"
          >
            <History className="h-3.5 w-3.5 text-slate-500" />
            <span>History</span>
            {threads.length > 0 && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {threads.length}
              </span>
            )}
          </button>

          {hasMessages && (
            <button
              type="button"
              onClick={startNewThread}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:text-[#0B1628]"
            >
              <Plus className="h-3.5 w-3.5" />
              New chat
            </button>
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {aiEnabled ? "GPT AI" : "Smart Search"}
        </span>
      </div>

      {/* Empty Centered Hero State OR Active Conversation */}
      {loadingThread ? (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
          Loading conversation…
        </div>
      ) : !hasMessages ? (
        <div className="flex flex-col items-center px-1 pt-8 pb-6 text-center sm:pt-14">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#F7F1E3] px-3.5 py-1.5 text-xs font-semibold text-[#8A6B2D]">
            <Sparkles className="h-3.5 w-3.5" />
            Ask Cwenar
          </div>
          <h1 className="max-w-xl text-3xl font-bold tracking-tight text-[#0B1628] sm:text-4xl">
            Ask anything about your jobs, specs &amp; files.
          </h1>
          <p className="mt-2.5 max-w-md text-[15px] leading-relaxed text-slate-500">
            Instant answers from blueprints, spreadsheets, measurements, and built-in field math.
          </p>

          {/* Elevated Central Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="mt-7 w-full rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-[0_8px_30px_rgba(11,22,40,0.06)] transition focus-within:border-[#B8934A] focus-within:shadow-[0_10px_36px_rgba(184,147,74,0.12)]"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about a measurement, rough opening, file, or math…"
              className="w-full bg-transparent px-3 py-2.5 text-[16px] text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
            />
            <div className="mt-1 flex items-center justify-between gap-2 px-1.5 pt-1">
              <div className="relative inline-flex items-center">
                <FolderOpen className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#B8934A]" />
                <select
                  aria-label="Search scope"
                  value={jobScope}
                  onChange={(e) => setJobScope(e.target.value)}
                  className="max-w-[200px] appearance-none rounded-full bg-[#F3F1EC] py-1.5 pr-7 pl-8 text-xs font-medium text-slate-700 transition hover:bg-slate-200/70 focus:outline-none sm:max-w-[260px]"
                >
                  <option value="">All Jobs &amp; Files</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-500" />
              </div>

              <div className="flex items-center gap-1.5">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    title={listening ? "Stop voice input" : "Speak question"}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                      listening
                        ? "bg-red-500 text-white"
                        : "text-slate-500 hover:bg-slate-100 hover:text-[#0B1628]"
                    }`}
                  >
                    {listening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={sending || !question.trim()}
                  aria-label="Send question"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B1628] text-white transition hover:bg-[#162B4D] disabled:opacity-35"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>

          {error && (
            <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          {/* Sleek Suggestion Pills */}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendQuestion(item.query)}
                className="rounded-full border border-slate-200/90 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition hover:border-[#B8934A] hover:bg-white hover:text-[#0B1628]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          {/* Conversation Thread */}
          <div className="space-y-6 pb-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user" ? "flex justify-end" : "flex justify-start"
                }
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] break-words rounded-2xl rounded-br-sm bg-[#0B1628] px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm">
                    {msg.content}
                  </div>
                ) : (
                  <div className="min-w-0 w-full rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F7F1E3] text-[#8A6B2D]">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#0B1628]">
                        Cwenar Assistant
                      </span>
                    </div>

                    <div className="min-w-0 break-words">
                      <RichText text={msg.content} />
                    </div>

                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                        {msg.citations.map((c, idx) => renderCitation(c, idx))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin text-[#B8934A]" />
                Searching jobs &amp; files…
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Sticky Bottom Follow-Up Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="sticky bottom-20 z-20 rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-[0_8px_30px_rgba(11,22,40,0.08)] backdrop-blur-md sm:bottom-4"
          >
            {error && (
              <p className="mb-2 rounded-xl bg-red-50 px-3 py-1.5 text-xs text-red-700">
                {error}
              </p>
            )}
            <div className="flex items-center gap-1.5">
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={listening ? "Stop voice input" : "Speak question"}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                    listening
                      ? "bg-red-500 text-white"
                      : "text-slate-500 hover:bg-slate-100 hover:text-[#0B1628]"
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a follow-up…"
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-[16px] text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !question.trim()}
                aria-label="Send follow-up"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B1628] text-white transition hover:bg-[#162B4D] disabled:opacity-35"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Slide-Over History Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-[#0B1628]/35 backdrop-blur-[2px]"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xs flex-col bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#0B1628]">Recent Questions</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={startNewThread}
              className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1628] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#162B4D]"
            >
              <Plus className="h-4 w-4 text-[#C9A456]" />
              New Question
            </button>

            <div className="flex-1 space-y-1 overflow-y-auto">
              {threads.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Your past Q&amp;As save here automatically.
                </p>
              ) : (
                threads.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => selectThread(t.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                      activeThreadId === t.id
                        ? "bg-[#F3F1EC] font-semibold text-[#0B1628]"
                        : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1628]"
                    }`}
                  >
                    <span className="truncate text-[13.5px]">{t.title}</span>
                    <button
                      type="button"
                      onClick={(e) => deleteThread(t.id, e)}
                      aria-label="Delete thread"
                      className="rounded-lg p-1 text-slate-400 opacity-70 hover:bg-red-50 hover:text-red-600 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
