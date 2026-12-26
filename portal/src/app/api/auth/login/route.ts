import crypto from "node:crypto";
import { sql } from "@/lib/db";
import {
  PRIVATE_NO_STORE_HEADERS,
  SESSION_TTL_SECONDS,
  buildSessionCookie,
  checkLoginRateLimit,
  errorResponse,
  hashSessionToken,
  verifySameOrigin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

function constantTimeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  if (!checkLoginRateLimit(request, 10, 15 * 60_000)) {
    return errorResponse(
      "Too many passcode attempts. Please wait a few minutes and try again.",
      429,
    );
  }

  const expected = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (!expected) {
    return errorResponse(
      "Passcode not configured yet. Add ADMIN_PASSWORD under Apps > App Secrets.",
      503,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorResponse("Invalid request");
  }

  const passcode = String(body.passcode ?? "");
  if (!passcode || passcode.length > 200) {
    return errorResponse("Please enter the Cwenar passcode.", 400);
  }

  if (!constantTimeMatch(passcode, expected)) {
    return errorResponse("Incorrect passcode. Please try again.", 401);
  }

  const nameRaw = String(body.name ?? "").trim().slice(0, 60);
  const label = nameRaw || "Cwenar Team";

  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();

  await sql(`delete from auth_sessions where expires_at < now()`).catch(
    () => undefined,
  );
  await sql(
    `insert into auth_sessions (token_hash, label, expires_at) values ($1, $2, $3)`,
    [tokenHash, label, expiresAt],
  );

  return Response.json(
    { ok: true, label },
    {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        "set-cookie": buildSessionCookie(request, token, SESSION_TTL_SECONDS),
      },
    },
  );
}
