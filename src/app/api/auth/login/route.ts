import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminMfaChallenges, users } from "@/db/schema";
import { encryptTotpSecret, createTotpSecret } from "@/lib/totp";
import { originAllowed } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

const CHALLENGE_COOKIE = "yasoe_admin_mfa";
const CHALLENGE_TTL_SECONDS = 5 * 60;
const attempts = new Map<string, { count: number; start: number }>();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(req: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Admin sign-in requires the database to be configured." }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now = Date.now();
  const currentAttempts = attempts.get(ip);
  const attemptsInWindow = currentAttempts && now - currentAttempts.start < 600_000;
  if (attemptsInWindow && currentAttempts.count >= 8) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    attempts.set(ip, { count: attemptsInWindow ? currentAttempts.count + 1 : 1, start: attemptsInWindow ? currentAttempts.start : now });
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  if (user.totpEnabled && !user.totpSecret) {
    return NextResponse.json({ error: "Two-factor authentication needs an owner reset. Contact the store owner." }, { status: 503 });
  }

  attempts.delete(ip);
  const cookieStore = await cookies();
  const previousToken = cookieStore.get(CHALLENGE_COOKIE)?.value;
  if (previousToken) await db.delete(adminMfaChallenges).where(eq(adminMfaChallenges.tokenHash, hashToken(previousToken)));

  await db.delete(adminMfaChallenges).where(lte(adminMfaChallenges.expiresAt, new Date()));
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000);
  const needsSetup = !user.totpEnabled;
  const secret = needsSetup ? createTotpSecret() : null;
  await db.insert(adminMfaChallenges).values({
    userId: user.id,
    tokenHash: hashToken(token),
    purpose: needsSetup ? "setup" : "login",
    pendingSecret: secret ? encryptTotpSecret(secret) : null,
    expiresAt,
  });
  cookieStore.set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth",
    maxAge: CHALLENGE_TTL_SECONDS,
  });

  if (secret) {
    return NextResponse.json({ stage: "setup", secret, account: user.email });
  }
  return NextResponse.json({ stage: "verify" });
}
