import { sql } from "@/lib/db";
import {
  PRIVATE_NO_STORE_HEADERS,
  SESSION_COOKIE_NAME,
  buildSessionCookie,
  hashSessionToken,
  parseCookieValue,
  verifySameOrigin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const token = parseCookieValue(request, SESSION_COOKIE_NAME);
  if (token) {
    const tokenHash = hashSessionToken(token);
    await sql(`delete from auth_sessions where token_hash = $1`, [tokenHash]).catch(
      () => undefined,
    );
  }

  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        "set-cookie": buildSessionCookie(request, "", 0),
      },
    },
  );
}
