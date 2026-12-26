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

const EXAMPLE_QUESTIONS = [
  "What is the range hood and fridge rough opening on River Road?",
  "How many squares of shingles and sq ft of siding for the Solebury Cape?",
  "Calculate 18'6\" x 14'4\" in sq ft with 10% waste for hardwood",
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
        className={`inline-flex max-w-full items-center gap-2 rounded-2xl bg-[#F3F0EA] px-4 py-2.5 text-left text-xs font-bold text-[#0B1628] transition ${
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
    <div className="mx-auto max-w-3xl">
      {loadingThread ? (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#C49D4E]" />
          Loading…
        </div>
      ) : !hasMessages ? (
        <div className="pt-4 sm:pt-10">
          {/* Calm, Simple Centered Focus */}
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1628] sm:text-4xl">
              Ask Cwenar
            </h1>
            <p className="mt-2 text-base text-slate-500">
              Ask about any job, measurement, rough opening, or uploaded file.
            </p>
          </div>

          {/* Big, Comfortable Prompt Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="cw-card mt-7 rounded-[28px] p-3.5 transition focus-within:ring-2 focus-within:ring-[#C49D4E]"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Type or speak your question…"
              className="w-full bg-transparent px-4 py-3.5 text-[18px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5 px-2 pb-1">
              <div className="relative inline-flex min-w-0 items-center">
                <FolderOpen className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#9E7B34]" />
                <select
                  aria-label="Job scope"
                  value={jobScope}
                  onChange={(e) => setJobScope(e.target.value)}
                  className="h-11 max-w-[230px] appearance-none truncate rounded-2xl bg-[#F3F0EA] pr-9 pl-10 text-sm font-bold text-[#0B1628] transition hover:bg-[#EAE3D3] focus:outline-none sm:max-w-[300px]"
                >
                  <option value="">All Jobs</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-500" />
              </div>

              <div className="flex items-center gap-2">
                {threads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="inline-flex h-11 items-center gap-1.5 rounded-2xl bg-[#F3F0EA] px-4 text-sm font-bold text-[#0B1628] transition hover:bg-[#EAE3D3]"
                  >
                    <History className="h-4 w-4 text-[#9E7B34]" />
                    <span className="hidden sm:inline">Past</span>
                  </button>
                )}
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    title={listening ? "Stop voice input" : "Speak question"}
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                      listening
                        ? "bg-red-500 text-white"
                        : "bg-[#F3F0EA] text-[#0B1628] hover:bg-[#EAE3D3]"
                    }`}
                  >
                    {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={sending || !question.trim()}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#0B1628] px-6 text-[15px] font-bold text-white shadow-md transition hover:bg-[#152A4A] disabled:opacity-35"
                >
                  <span>Ask</span>
                  <ArrowUp className="h-4 w-4 text-[#E0BE74]" />
                </button>
              </div>
            </div>
          </form>

          {error && (
            <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          {/* Just 3 Big, Clean Example Questions */}
          <div className="mt-6 space-y-2.5">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuestion(q)}
                className="cw-card cw-card-hover flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-[15px] font-semibold text-[#0B1628]"
              >
                <span>{q}</span>
                <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-[#9E7B34]" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          {/* Clean Top Bar for Active Chat */}
          <div className="mb-5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={startNewThread}
              className="cw-card inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#0B1628] hover:bg-[#FAF8F4]"
            >
              <Plus className="h-4 w-4 text-[#9E7B34]" />
              New Question
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="cw-card inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#0B1628] hover:bg-[#FAF8F4]"
            >
              <History className="h-4 w-4 text-[#9E7B34]" />
              Past ({threads.length})
            </button>
          </div>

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
                        Cwenar Bot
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
                Looking that up…
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Sticky Bottom Follow-Up */}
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
                placeholder="Ask a follow-up…"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[17px] font-medium text-[#0B1628] placeholder:text-slate-400 focus:outline-none"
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

      {/* Slide-Over Past Chats Drawer */}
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
                  Your saved questions appear here.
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
