import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { and, eq, isNull, lt, or, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminActivityLogs, adminMfaChallenges, users } from "@/db/schema";
import { createTotpSecret, decryptTotpSecret, encryptTotpSecret, matchingTotpStep } from "@/lib/totp";
import { createSession, originAllowed } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

const CHALLENGE_COOKIE = "yasoe_admin_mfa";
const CHALLENGE_TTL_SECONDS = 5 * 60;
const attempts = new Map<string, { count: number; start: number }>();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

function isRateLimited(ip: string, now: number) {
  const current = attempts.get(ip);
  return Boolean(current && now - current.start < 600_000 && current.count >= 8);
}
function recordFailure(ip: string, now: number) {
  const current = attempts.get(ip);
  if (current && now - current.start < 600_000) attempts.set(ip, { count: current.count + 1, start: current.start });
  else attempts.set(ip, { count: 1, start: now });
}

export async function POST(req: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Admin sign-in requires the database to be configured." }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now = Date.now();
  if (isRateLimited(ip, now)) return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  if (typeof body === "object" && body !== null && "code" in body) {
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!/^\d{6}$/.test(code)) return NextResponse.json({ error: "Enter the current six-digit authenticator code." }, { status: 400 });

    const enrolledUsers = await db.select().from(users).where(and(eq(users.active, true), eq(users.totpEnabled, true)));
    const matches: Array<{ user: typeof enrolledUsers[number]; step: number }> = [];
    try {
      for (const user of enrolledUsers) {
        if (!user.totpSecret) continue;
        const step = matchingTotpStep(decryptTotpSecret(user.totpSecret), code);
        if (step !== null && (user.totpLastStep === null || step > user.totpLastStep)) matches.push({ user, step });
      }
    } catch {
      return NextResponse.json({ error: "Authenticator sign-in is temporarily unavailable." }, { status: 503 });
    }

    if (matches.length !== 1) {
      recordFailure(ip, now);
      return NextResponse.json({ error: "That authenticator code is invalid, expired, or already used." }, { status: 401 });
    }

    const { user, step } = matches[0];
    try {
      await db.transaction(async (tx) => {
        const [updated] = await tx.update(users)
          .set({ totpLastStep: step, lastLoginAt: new Date(), updatedAt: new Date() })
          .where(and(eq(users.id, user.id), eq(users.active, true), eq(users.totpEnabled, true), or(isNull(users.totpLastStep), lt(users.totpLastStep, step))))
          .returning({ id: users.id });
        if (!updated) throw new Error("Authenticator code already used.");
        await tx.insert(adminActivityLogs).values({
          actorId: user.id,
          action: "admin.login",
          recordType: "user",
          recordId: user.id,
          ip,
        });
      });
      attempts.delete(ip);
      await createSession(user.id, user.role);
      return NextResponse.json({ user: { name: user.name, role: user.role } });
    } catch {
      recordFailure(ip, now);
      return NextResponse.json({ error: "That authenticator code is invalid, expired, or already used." }, { status: 401 });
    }
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    recordFailure(ip, now);
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  if (user.totpEnabled) {
    return NextResponse.json({ error: "This account is already set up. Use its authenticator code to sign in." }, { status: 409 });
  }

  attempts.delete(ip);
  const cookieStore = await cookies();
  const previousToken = cookieStore.get(CHALLENGE_COOKIE)?.value;
  if (previousToken) await db.delete(adminMfaChallenges).where(eq(adminMfaChallenges.tokenHash, hashToken(previousToken)));

  await db.delete(adminMfaChallenges).where(lte(adminMfaChallenges.expiresAt, new Date()));
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000);
  const secret = createTotpSecret();
  await db.insert(adminMfaChallenges).values({
    userId: user.id,
    tokenHash: hashToken(token),
    purpose: "setup",
    pendingSecret: encryptTotpSecret(secret),
    expiresAt,
  });
  cookieStore.set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth",
    maxAge: CHALLENGE_TTL_SECONDS,
  });

  return NextResponse.json({ stage: "setup", secret, account: user.email });
}
