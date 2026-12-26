import crypto from "node:crypto";
import { getIdentity } from "../../cursor/identity";
import { sql } from "./db";

export const SESSION_COOKIE_NAME = "cw_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthenticatedViewer {
  sub: string;
  label: string;
  kind: "person" | "key" | "passcode";
  authMode: "cursor" | "passcode";
  simulated: boolean;
}

export const PRIVATE_NO_STORE_HEADERS = {
  "cache-control": "private, no-store",
} as const;

export function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

export function errorResponse(message: string, status = 400): Response {
  return Response.json(
    { error: message },
    { status, headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export function getViewerLabel(viewer: AuthenticatedViewer): string {
  return viewer.label;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function parseCookieValue(request: Request, name: string): string {
  const raw = request.headers.get("cookie") ?? "";
  if (!raw) return "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
}

export function buildSessionCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number,
): string {
  const isSecure =
    (process.env.CURSOR_APP_ID?.trim() ?? "") !== "" ||
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

/**
 * CSRF protection for browser state-changing requests.
 * Never compares Origin against Host/X-Forwarded-Host (which differ behind the app host proxy).
 */
export function verifySameOrigin(request: Request): Response | null {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite !== null) {
    if (secFetchSite === "same-origin" || secFetchSite === "none") {
      return null;
    }
    return errorResponse("Cross-site request blocked", 403);
  }
  const hasCookie = (request.headers.get("cookie") ?? "").trim() !== "";
  if (hasCookie) {
    const origin = request.headers.get("origin");
    if (!origin || origin === "null") {
      return errorResponse("Missing request origin", 403);
    }
  }
  return null;
}

async function getPasscodeSession(
  request: Request,
): Promise<AuthenticatedViewer | null> {
  const token = parseCookieValue(request, SESSION_COOKIE_NAME);
  if (!token || token.length < 20 || token.length > 200) return null;
  const tokenHash = hashSessionToken(token);
  const rows = await sql<{ token_hash: string; label: string }>(
    `select token_hash, label
     from auth_sessions
     where token_hash = $1 and expires_at > now()`,
    [tokenHash],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    sub: `passcode:${row.token_hash.slice(0, 16)}`,
    label: row.label || "Cwenar Team",
    kind: "passcode",
    authMode: "passcode",
    simulated: false,
  };
}

export async function authenticateRequest(
  request: Request,
  options?: { mutate?: boolean },
): Promise<AuthenticatedViewer | Response> {
  if (options?.mutate) {
    const csrfError = verifySameOrigin(request);
    if (csrfError) return csrfError;
  }

  // 1. Passcode session cookie (works for public-link family/team access)
  const passcodeSession = await getPasscodeSession(request);
  if (passcodeSession) {
    return passcodeSession;
  }

  // 2. Grok Build verified identity (works when app is Private/Team or called with API key)
  const identity = await getIdentity(request);
  const hasAdminPassword = (process.env.ADMIN_PASSWORD?.trim() ?? "") !== "";
  if (identity.verified && (!identity.simulated || !hasAdminPassword)) {
    const label =
      identity.kind === "key"
        ? identity.name
          ? `${identity.name} (key)`
          : "API Key"
        : identity.name || identity.email || "Team Member";
    return {
      sub: identity.sub,
      label,
      kind: identity.kind,
      authMode: "cursor",
      simulated: identity.simulated,
    };
  }

  return errorResponse("Authentication required", 401);
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\r\n\0/\\]+/g, "_")
    .replace(/[^a-zA-Z0-9._\- ()]/g, "_")
    .trim();
  return cleaned.slice(0, 180) || "file";
}

const SAFE_INLINE_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/csv",
]);

export function canPreviewInline(mimeType: string): boolean {
  const base = mimeType.toLowerCase().split(";")[0].trim();
  return SAFE_INLINE_MIMES.has(base);
}

// Per-viewer / per-IP sliding-window rate limiters
const rateCache = globalThis as unknown as {
  botHits?: Map<string, number[]>;
  loginHits?: Map<string, number[]>;
};

export function checkBotRateLimit(sub: string, limit = 30, windowMs = 60_000): boolean {
  rateCache.botHits ??= new Map();
  const now = Date.now();
  const timestamps = (rateCache.botHits.get(sub) ?? []).filter(
    (t) => now - t < windowMs,
  );
  if (timestamps.length >= limit) {
    rateCache.botHits.set(sub, timestamps);
    return false;
  }
  timestamps.push(now);
  rateCache.botHits.set(sub, timestamps);
  return true;
}

export function checkLoginRateLimit(
  request: Request,
  limit = 10,
  windowMs = 15 * 60_000,
): boolean {
  rateCache.loginHits ??= new Map();
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const timestamps = (rateCache.loginHits.get(ip) ?? []).filter(
    (t) => now - t < windowMs,
  );
  if (timestamps.length >= limit) {
    rateCache.loginHits.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateCache.loginHits.set(ip, timestamps);
  return true;
}
