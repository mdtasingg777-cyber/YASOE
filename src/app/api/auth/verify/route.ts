import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminActivityLogs, adminMfaChallenges, users } from "@/db/schema";
import { createSession, originAllowed } from "@/lib/auth";
import { decryptTotpSecret, encryptTotpSecret, matchingTotpStep } from "@/lib/totp";

const CHALLENGE_COOKIE = "yasoe_admin_mfa";
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(req: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Admin sign-in requires the database to be configured." }, { status: 503 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const code = typeof body === "object" && body !== null && "code" in body && typeof body.code === "string" ? body.code.trim() : "";
  if (!/^\d{6}$/.test(code)) return NextResponse.json({ error: "Enter the current six-digit authenticator code." }, { status: 400 });

  const cookieStore = await cookies();
  const token = cookieStore.get(CHALLENGE_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Your sign-in step expired. Start again." }, { status: 401 });

  const [record] = await db.select({ challenge: adminMfaChallenges, user: users })
    .from(adminMfaChallenges)
    .innerJoin(users, eq(adminMfaChallenges.userId, users.id))
    .where(and(
      eq(adminMfaChallenges.tokenHash, hashToken(token)),
      gt(adminMfaChallenges.expiresAt, new Date()),
      eq(users.active, true),
    )).limit(1);

  if (!record) {
    cookieStore.delete(CHALLENGE_COOKIE);
    return NextResponse.json({ error: "Your sign-in step expired. Start again." }, { status: 401 });
  }

  const { challenge, user } = record;
  if ((challenge.purpose !== "setup" && challenge.purpose !== "login")
    || (challenge.purpose === "setup" && (user.totpEnabled || !challenge.pendingSecret))
    || (challenge.purpose === "login" && (!user.totpEnabled || !user.totpSecret))) {
    cookieStore.delete(CHALLENGE_COOKIE);
    return NextResponse.json({ error: "This sign-in step is no longer valid. Start again." }, { status: 401 });
  }

  let secret: string;
  try {
    secret = challenge.purpose === "setup"
      ? decryptTotpSecret(challenge.pendingSecret!)
      : decryptTotpSecret(user.totpSecret!);
  } catch {
    cookieStore.delete(CHALLENGE_COOKIE);
    return NextResponse.json({ error: "Two-factor verification is temporarily unavailable." }, { status: 503 });
  }

  const matchedStep = matchingTotpStep(secret, code);
  if (matchedStep === null || (challenge.purpose === "login" && user.totpLastStep !== null && matchedStep <= user.totpLastStep)) {
    const [updated] = await db.update(adminMfaChallenges)
      .set({ attempts: sql`${adminMfaChallenges.attempts} + 1` })
      .where(eq(adminMfaChallenges.id, challenge.id))
      .returning({ attempts: adminMfaChallenges.attempts });
    if (updated && updated.attempts >= 5) {
      await db.delete(adminMfaChallenges).where(eq(adminMfaChallenges.id, challenge.id));
      cookieStore.delete(CHALLENGE_COOKIE);
      return NextResponse.json({ error: "Too many incorrect codes. Sign in again to retry." }, { status: 429 });
    }
    return NextResponse.json({ error: "That authenticator code is invalid or expired." }, { status: 401 });
  }

  try {
    await db.transaction(async (tx) => {
      const [consumed] = await tx.delete(adminMfaChallenges)
        .where(eq(adminMfaChallenges.id, challenge.id))
        .returning({ id: adminMfaChallenges.id });
      if (!consumed) throw new Error("This sign-in step was already used.");
      if (challenge.purpose === "setup") {
        const [enabled] = await tx.update(users)
          .set({ totpSecret: encryptTotpSecret(secret), totpEnabled: true, totpLastStep: matchedStep, updatedAt: new Date() })
          .where(and(eq(users.id, user.id), eq(users.totpEnabled, false)))
          .returning({ id: users.id });
        if (!enabled) throw new Error("MFA setup is no longer valid.");
      } else {
        const [updated] = await tx.update(users).set({ totpLastStep: matchedStep, updatedAt: new Date() })
          .where(and(eq(users.id, user.id), eq(users.totpEnabled, true), or(isNull(users.totpLastStep), lt(users.totpLastStep, matchedStep))))
          .returning({ id: users.id });
        if (!updated) throw new Error("That authenticator code has already been used.");
      }
      await tx.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      await tx.insert(adminActivityLogs).values({
        actorId: user.id,
        action: challenge.purpose === "setup" ? "admin.mfa_enrolled_and_login" : "admin.login",
        recordType: "user",
        recordId: user.id,
        ip: req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown",
      });
    });
    await createSession(user.id, user.role);
    cookieStore.delete(CHALLENGE_COOKIE);
    return NextResponse.json({ user: { name: user.name, role: user.role } });
  } catch {
    return NextResponse.json({ error: "Could not complete sign-in. Start again." }, { status: 500 });
  }
}
