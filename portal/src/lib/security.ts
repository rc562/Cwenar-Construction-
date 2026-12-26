import { requireIdentity } from "../../cursor/identity";

export type VerifiedViewer = Exclude<
  Awaited<ReturnType<typeof requireIdentity>>,
  Response
>;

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

export function getViewerLabel(identity: VerifiedViewer): string {
  if (identity.kind === "key") {
    return identity.name ? `${identity.name} (key)` : "API Key";
  }
  return identity.name || identity.email || "Team Member";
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

export async function authenticateRequest(
  request: Request,
  options?: { mutate?: boolean },
): Promise<VerifiedViewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return identity;
  }
  if (options?.mutate) {
    const csrfError = verifySameOrigin(request);
    if (csrfError) return csrfError;
  }
  return identity;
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

// Simple per-viewer sliding-window rate limiter for AI bot requests
const botRateCache = globalThis as unknown as {
  botHits?: Map<string, number[]>;
};

export function checkBotRateLimit(sub: string, limit = 30, windowMs = 60_000): boolean {
  botRateCache.botHits ??= new Map();
  const now = Date.now();
  const timestamps = (botRateCache.botHits.get(sub) ?? []).filter(
    (t) => now - t < windowMs,
  );
  if (timestamps.length >= limit) {
    botRateCache.botHits.set(sub, timestamps);
    return false;
  }
  timestamps.push(now);
  botRateCache.botHits.set(sub, timestamps);
  return true;
}
