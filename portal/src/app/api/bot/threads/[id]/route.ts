import { sql } from "@/lib/db";
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from "@/lib/security";
import type { BotCitation, BotMessageRecord, BotThreadRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  const [thread] = await sql<BotThreadRecord>(
    `select * from bot_threads where id = $1`,
    [id],
  );
  if (!thread) return errorResponse("Conversation not found", 404);

  const rows = await sql<{
    id: string;
    thread_id: string;
    role: "user" | "assistant";
    content: string;
    citations_json: string;
    engine: "openai" | "smart-search";
    created_at: string;
  }>(
    `select id, thread_id, role, content, citations_json, engine, created_at
     from bot_messages
     where thread_id = $1
     order by created_at asc
     limit 100`,
    [id],
  );

  const messages: BotMessageRecord[] = rows.map((r) => {
    let citations: BotCitation[] = [];
    try {
      citations = JSON.parse(r.citations_json) as BotCitation[];
    } catch {
      citations = [];
    }
    return {
      id: r.id,
      thread_id: r.thread_id,
      role: r.role,
      content: r.content,
      citations,
      engine: r.engine,
      created_at: r.created_at,
    };
  });

  return jsonResponse({ thread, messages });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  const { id } = await context.params;
  await sql(`delete from bot_threads where id = $1`, [id]);
  return jsonResponse({ deleted: true });
}
