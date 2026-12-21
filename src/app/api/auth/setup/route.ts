import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, lte } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminMfaChallenges, users } from "@/db/schema";
import { createTotpSecret, encryptTotpSecret } from "@/lib/totp";
import { originAllowed } from "@/lib/auth";

const CHALLENGE_COOKIE = "yasoe_admin_mfa";
const CHALLENGE_TTL_SECONDS = 5 * 60;
const attempts = new Map<string, { count: number; start: number }>();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(req: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Admin setup requires the database to be configured." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now = Date.now();
  const current = attempts.get(ip);
  if (current && now - current.start < 600_000 && current.count >= 3) {
    return NextResponse.json({ error: "Too many setup attempts. Try again later." }, { status: 429 });
  }

  // First-claim enrollment is limited to the uniquely provisioned active owner.
  const activeOwners = await db.select().from(users)
    .where(and(eq(users.active, true), eq(users.role, "owner")));
  const [enrolled] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.active, true), eq(users.totpEnabled, true))).limit(1);
  if (enrolled) return NextResponse.json({ error: "Authenticator setup is already complete. Sign in with your code." }, { status: 409 });
  if (activeOwners.length !== 1) {
    return NextResponse.json({ error: "First-time setup needs exactly one active owner account. Provision or restore the owner account, then try again." }, { status: 409 });
  }
  const user = activeOwners[0];

  const cookieStore = await cookies();
  const previousToken = cookieStore.get(CHALLENGE_COOKIE)?.value;
  if (previousToken) await db.delete(adminMfaChallenges).where(eq(adminMfaChallenges.tokenHash, hashToken(previousToken)));
  await db.delete(adminMfaChallenges).where(lte(adminMfaChallenges.expiresAt, new Date()));

  const token = randomBytes(32).toString("hex");
  const secret = createTotpSecret();
  await db.insert(adminMfaChallenges).values({
    userId: user.id,
    tokenHash: hashToken(token),
    purpose: "setup",
    pendingSecret: encryptTotpSecret(secret),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000),
  });
  cookieStore.set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth",
    maxAge: CHALLENGE_TTL_SECONDS,
  });
  attempts.set(ip, current && now - current.start < 600_000 ? { count: current.count + 1, start: current.start } : { count: 1, start: now });
  return NextResponse.json({ secret, account: user.email });
}
