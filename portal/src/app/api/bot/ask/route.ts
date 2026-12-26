import crypto from "node:crypto";
import { answerQuestion } from "@/lib/bot-engine";
import { sql } from "@/lib/db";
import {
  authenticateRequest,
  checkBotRateLimit,
  errorResponse,
  getViewerLabel,
  jsonResponse,
} from "@/lib/security";
import type { BotMessageRecord, BotThreadRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  if (!checkBotRateLimit(viewer.sub, 30, 60_000)) {
    return errorResponse("Too many questions in a short time — please wait a moment.", 429);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const question = String(body.question ?? "").trim();
  if (!question) {
    return errorResponse("Please type a question first");
  }
  if (question.length > 2000) {
    return errorResponse("Question is too long (max 2,000 characters)");
  }

  const jobIdRaw = String(body.jobId ?? "").trim();
  const jobId = jobIdRaw || null;
  let threadId = String(body.threadId ?? "").trim();
  let thread: BotThreadRecord | undefined;

  if (threadId) {
    const [existing] = await sql<BotThreadRecord>(
      `select * from bot_threads where id = $1`,
      [threadId],
    );
    thread = existing;
  }

  if (!thread) {
    threadId = `thread-${crypto.randomUUID()}`;
    const title =
      question.length > 64 ? `${question.slice(0, 61)}…` : question;
    const [created] = await sql<BotThreadRecord>(
      `insert into bot_threads (id, title, job_id, created_by)
       values ($1, $2, $3, $4)
       returning *`,
      [threadId, title, jobId, getViewerLabel(viewer)],
    );
    thread = created;
  }

  const historyRows = await sql<{ role: "user" | "assistant"; content: string }>(
    `select role, content from bot_messages where thread_id = $1 order by created_at desc limit 8`,
    [thread.id],
  );
  const history = historyRows.reverse();

  const userMsgId = `msg-${crypto.randomUUID()}`;
  const [userRow] = await sql<{ created_at: string }>(
    `insert into bot_messages (id, thread_id, role, content, citations_json, engine)
     values ($1, $2, 'user', $3, '[]', 'smart-search')
     returning created_at`,
    [userMsgId, thread.id, question],
  );

  const result = await answerQuestion({
    question,
    jobId,
    history,
  });

  const botMsgId = `msg-${crypto.randomUUID()}`;
  const [botRow] = await sql<{ created_at: string }>(
    `insert into bot_messages (id, thread_id, role, content, citations_json, engine)
     values ($1, $2, 'assistant', $3, $4, $5)
     returning created_at`,
    [
      botMsgId,
      thread.id,
      result.answer,
      JSON.stringify(result.citations),
      result.engine,
    ],
  );

  await sql(
    `update bot_threads set updated_at = now(), job_id = $2 where id = $1`,
    [thread.id, jobId],
  );

  const userMessage: BotMessageRecord = {
    id: userMsgId,
    thread_id: thread.id,
    role: "user",
    content: question,
    citations: [],
    engine: "smart-search",
    created_at: userRow.created_at,
  };

  const assistantMessage: BotMessageRecord = {
    id: botMsgId,
    thread_id: thread.id,
    role: "assistant",
    content: result.answer,
    citations: result.citations,
    engine: result.engine,
    created_at: botRow.created_at,
  };

  return jsonResponse({
    thread,
    userMessage,
    assistantMessage,
  });
}
