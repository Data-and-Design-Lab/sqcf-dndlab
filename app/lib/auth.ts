// Server-only module (uses node:crypto and request cookies).
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

// One shared admin password (ADMIN_PASSWORD, server-side only).
// A session is a cookie "<expiry>.<hmac>" signed with a key derived from the
// password, so changing the password logs everyone out.

export const SESSION_COOKIE = "sqcf_admin";
const SESSION_DAYS = 30;

function key(): Buffer | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHash("sha256").update(`sqcf-admin:${pw}`).digest();
}

function sign(payload: string, k: Buffer): string {
  return createHmac("sha256", k).update(payload).digest("base64url");
}

export function adminConfigured(): boolean {
  return !!process.env.ADMIN_PASSWORD;
}

export function checkPassword(input: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(pw).digest();
  return timingSafeEqual(a, b);
}

export function createSessionToken(): { token: string; maxAge: number } {
  const k = key();
  if (!k) throw new Error("ADMIN_PASSWORD is not set");
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const exp = String(Date.now() + maxAge * 1000);
  return { token: `${exp}.${sign(exp, k)}`, maxAge };
}

export function verifySessionToken(token: string | undefined): boolean {
  const k = key();
  if (!k || !token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expected = Buffer.from(sign(exp, k));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function isAdmin(): boolean {
  return verifySessionToken(cookies().get(SESSION_COOKIE)?.value);
}

/** Use at the top of every admin API handler: `const denied = requireAdmin(); if (denied) return denied;` */
export function requireAdmin(): Response | null {
  if (isAdmin()) return null;
  return Response.json({ error: "Not logged in" }, { status: 401 });
}
