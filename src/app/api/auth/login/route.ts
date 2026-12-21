import { and, eq, isNull, lt, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminActivityLogs, users } from "@/db/schema";
import { decryptTotpSecret, matchingTotpStep } from "@/lib/totp";
import { createSession, originAllowed } from "@/lib/auth";

const attempts = new Map<string, { count: number; start: number }>();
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
  const code = typeof body === "object" && body !== null && "code" in body && typeof body.code === "string" ? body.code.trim() : "";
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
      await tx.insert(adminActivityLogs).values({ actorId: user.id, action: "admin.login", recordType: "user", recordId: user.id, ip });
    });
    attempts.delete(ip);
    await createSession(user.id, user.role);
    return NextResponse.json({ user: { name: user.name, role: user.role } });
  } catch {
    recordFailure(ip, now);
    return NextResponse.json({ error: "That authenticator code is invalid, expired, or already used." }, { status: 401 });
  }
}
