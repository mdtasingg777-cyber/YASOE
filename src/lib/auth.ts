import { cookies, headers } from "next/headers";
import { createHash, randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminSessions, users } from "@/db/schema";

const COOKIE = "yasoe_admin";
const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET || "development-only-change-this-session-secret-now");
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export async function createSession(userId: string, role: string) {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  if (!db) throw new Error("Database is not configured");
  const raw = randomUUID() + randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 12 * 1000);
  const token = await new SignJWT({ sub: userId, role, sid: raw }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("12h").sign(secret());
  await db.insert(adminSessions).values({ userId, tokenHash: hash(raw), expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", expires: expiresAt });
}
export async function clearSession() {
  const jar = await cookies(); const token = jar.get(COOKIE)?.value;
  if (token && db) try { const { payload } = await jwtVerify(token, secret()); if (typeof payload.sid === "string") await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hash(payload.sid))); } catch {}
  jar.delete(COOKIE);
}
export async function getAdmin() {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) return null;
  if (!db) return null;
  try {
    const token = (await cookies()).get(COOKIE)?.value; if (!token) return null;
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
    const [session] = await db.select({ user: users }).from(adminSessions).innerJoin(users, eq(adminSessions.userId, users.id)).where(and(eq(adminSessions.tokenHash, hash(payload.sid)), gt(adminSessions.expiresAt, new Date()), eq(users.active, true))).limit(1);
    return session?.user || null;
  } catch { return null; }
}
export async function requireAdmin(roles?: string[]) {
  const user = await getAdmin();
  if (!user || (roles && !roles.includes(user.role))) return null;
  return user;
}
export async function originAllowed() {
  const h = await headers(); const origin = h.get("origin"); const host = h.get("x-forwarded-host") || h.get("host");
  if (!origin) return process.env.NODE_ENV !== "production";
  try { const u = new URL(origin); return u.host === host; } catch { return false; }
}
