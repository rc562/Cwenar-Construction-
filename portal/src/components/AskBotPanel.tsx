"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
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
  MessageSquare,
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
  "What is the range hood and fridge rough opening on River Road?",
  "How many squares of shingles and sq ft of siding for the Solebury Cape?",
  "What are the footing depth and concrete yards for the Buckingham pavilion?",
  "Calculate 18'6\" x 14'4\" in sq ft with 10% waste for hardwood",
  "What are the IRC stair riser and tread minimums?",
  "Summarize all active jobs and field notes",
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
        <FileText className="h-3.5 w-3.5 text-[#A9873F]" />
      ) : c.kind === "measurement" ? (
        <Ruler className="h-3.5 w-3.5 text-[#2E6FB4]" />
      ) : c.kind === "job" ? (
        <FolderOpen className="h-3.5 w-3.5 text-[#0F1D33]" />
      ) : c.kind === "calculator" ? (
        <Calculator className="h-3.5 w-3.5 text-emerald-700" />
      ) : (
        <BookOpen className="h-3.5 w-3.5 text-[#6B6350]" />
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
        className={`flex min-w-0 w-full items-start gap-2 overflow-hidden rounded border border-[#DED6C3] bg-[#F7F4EE] px-3 py-2 text-left transition ${
          clickable ? "cursor-pointer hover:border-[#A9873F] hover:bg-white" : "cursor-default"
        }`}
      >
        <span className="mt-0.5 shrink-0">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-[#0F1D33]">
            {c.title}
          </span>
          {c.subtitle && (
            <span className="block truncate text-[11px] text-[#6B6350]">
              {c.subtitle}
            </span>
          )}
        </span>
      </button>
    );
  }

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Saved Chats Sidebar */}
      <aside className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[#DED6C3] bg-[#FDFCF9] p-3.5 lg:h-[72vh]">
        <button
          type="button"
          onClick={startNewThread}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded bg-[#0F1D33] px-4 py-3 text-xs font-bold tracking-[0.16em] text-[#FDFCF9] uppercase transition hover:bg-[#16305B]"
        >
          <Plus className="h-4 w-4 text-[#C4A055]" />
          New Question
        </button>

        <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold tracking-[0.16em] text-[#6B6350] uppercase">
          <span>Recent Questions</span>
          <span>{threads.length}</span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto max-h-44 lg:max-h-none">
          {threads.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-[#6B6350]">
              Past Q&amp;As save here automatically so you and Dad can look them back up anytime.
            </p>
          ) : (
            threads.map((t) => (
              <div
                key={t.id}
                onClick={() => selectThread(t.id)}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2.5 text-sm transition ${
                  activeThreadId === t.id
                    ? "bg-[#0F1D33] text-[#FDFCF9]"
                    : "text-[#0F1D33] hover:bg-[#F7F4EE]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <MessageSquare
                    className={`h-3.5 w-3.5 shrink-0 ${
                      activeThreadId === t.id ? "text-[#C4A055]" : "text-[#A9873F]"
                    }`}
                  />
                  <span className="truncate text-[13.5px] font-medium">
                    {t.title}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={(e) => deleteThread(t.id, e)}
                  aria-label="Delete thread"
                  className={`rounded p-1 opacity-60 hover:opacity-100 ${
                    activeThreadId === t.id ? "hover:bg-white/15" : "hover:bg-[#ECE6D8]"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="mt-3 rounded border border-[#ECE6D8] bg-[#F7F4EE] p-3 text-xs text-[#5A5546]">
          <div className="flex items-center gap-1.5 font-semibold text-[#0F1D33]">
            <Sparkles className="h-3.5 w-3.5 text-[#A9873F]" />
            {aiEnabled ? "AI Mode Active (GPT)" : "Built-in Smart Field Search"}
          </div>
          <p className="mt-1 leading-relaxed text-[11.5px]">
            {aiEnabled
              ? "Reading all jobs, measurements, and extracted PDF/Excel/Word file text with OpenAI."
              : "Searching all live jobs, measurements, and uploaded files + built-in math calculator. Add OPENAI_API_KEY in App Secrets for full conversational GPT."}
          </p>
        </div>
      </aside>

      {/* Main Ask Cwenar Bot Window */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[#DED6C3] bg-[#FDFCF9] shadow-sm lg:h-[72vh]">
        {/* Top Scope Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE6D8] bg-[#F7F4EE] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-display text-2xl leading-none text-[#0F1D33]">
              Ask Cwenar
            </h2>
            <p className="mt-1 text-xs text-[#5A5546]">
              Ask about job measurements, rough openings, uploaded plans, specs, or construction math
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label
              htmlFor="bot-job-scope"
              className="shrink-0 text-[11px] font-semibold tracking-[0.14em] text-[#5A5546] uppercase"
            >
              Scope:
            </label>
            <select
              id="bot-job-scope"
              value={jobScope}
              onChange={(e) => setJobScope(e.target.value)}
              className="min-w-0 flex-1 rounded border border-[#CFC6B2] bg-white px-3 py-2 text-sm font-medium text-[#0F1D33] focus:border-[#0F1D33] focus:outline-none sm:flex-none"
            >
              <option value="">All Jobs &amp; Files</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loadingThread ? (
            <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A5546]">
              <Loader2 className="h-4 w-4 animate-spin text-[#A9873F]" />
              Loading conversation…
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-4">
              <div className="rounded-md border border-[#DED6C3] bg-[#F7F4EE] p-5">
                <p className="text-[11px] font-bold tracking-[0.2em] text-[#A9873F] uppercase">
                  Ready for the jobsite
                </p>
                <h3 className="mt-1 font-display text-3xl text-[#0F1D33]">
                  What do you need to check on a job?
                </h3>
                <p className="mt-2 font-serif-body text-[15.5px] leading-relaxed text-[#4A4638]">
                  Type any question in plain English — or tap the mic to speak it. I search across every job folder, recorded measurement, and uploaded native file (PDF, Excel, CSV, Word, DXF, and field notes) and link you right back to the source.
                </p>
              </div>

              <div className="mt-5">
                <p className="mb-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#6B6350] uppercase">
                  Tap a question to try it right now
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuestion(prompt)}
                      className="rounded border border-[#DED6C3] bg-white px-4 py-3 text-left text-[14px] leading-snug text-[#0F1D33] transition hover:border-[#A9873F] hover:bg-[#F7F4EE]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === "user"
                      ? "flex justify-end"
                      : "flex justify-start"
                  }
                >
                  {msg.role === "user" ? (
                    <div className="max-w-[85%] break-words rounded-md bg-[#0F1D33] px-4 py-3 text-[15.5px] leading-relaxed text-[#FDFCF9] shadow-sm">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="min-w-0 w-full overflow-hidden break-words rounded-md border border-[#DED6C3] bg-white p-4 shadow-sm">
                      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#ECE6D8] pb-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-[#0F1D33] uppercase">
                          <Sparkles className="h-3.5 w-3.5 text-[#A9873F]" />
                          Cwenar Assistant
                        </span>
                        <span className="rounded bg-[#F7F4EE] px-2 py-0.5 text-[10.5px] font-semibold text-[#6B6350]">
                          {msg.engine === "openai" ? "GPT AI" : "Smart Field Search"}
                        </span>
                      </div>

                      <RichText text={msg.content} />

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-4 border-t border-[#ECE6D8] pt-3">
                          <p className="mb-2 text-[10.5px] font-semibold tracking-[0.16em] text-[#6B6350] uppercase">
                            Sources &amp; Quick Links
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {msg.citations.map((c, idx) => renderCitation(c, idx))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-center gap-2.5 rounded-md border border-[#DED6C3] bg-[#F7F4EE] px-4 py-3 text-sm text-[#0F1D33]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#A9873F]" />
                  Checking jobs, measurements, and native files…
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          className="border-t border-[#DED6C3] bg-[#F7F4EE] p-3.5 sm:p-4"
        >
          {error && (
            <p className="mb-2 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs text-red-900">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2">
            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoice}
                title={listening ? "Stop voice input" : "Speak your question"}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded border transition ${
                  listening
                    ? "border-red-500 bg-red-600 text-white"
                    : "border-[#CFC6B2] bg-white text-[#0F1D33] hover:border-[#0F1D33]"
                }`}
              >
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
            )}
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask anything — e.g. 'What's the kitchen island size on River Road?' or '16x22 with 10% waste'"
              className="h-12 flex-1 rounded border border-[#CFC6B2] bg-white px-4 text-[16px] text-[#0F1D33] placeholder:text-[#8D8776] focus:border-[#0F1D33] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded bg-[#A9873F] px-5 text-xs font-bold tracking-[0.16em] text-[#0B1628] uppercase transition hover:bg-[#C4A055] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
