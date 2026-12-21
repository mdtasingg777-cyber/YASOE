import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, lte, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { adminMfaChallenges, users } from "@/db/schema";
import { createTotpSecret, encryptTotpSecret } from "@/lib/totp";
import { originAllowed } from "@/lib/auth";

const CHALLENGE_COOKIE = "yasoe_admin_mfa";
const CHALLENGE_TTL_SECONDS = 5 * 60;
const attempts = new Map<string, { count: number; start: number }>();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
class SetupConflict extends Error {}

export async function POST(req: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Admin setup requires the database to be configured." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now = Date.now();
  const current = attempts.get(ip);
  if (current && now - current.start < 600_000 && current.count >= 3) {
    return NextResponse.json({ error: "Too many setup attempts. Try again later." }, { status: 429 });
  }

  const cookieStore = await cookies();
  const previousToken = cookieStore.get(CHALLENGE_COOKIE)?.value;
  const token = randomBytes(32).toString("hex");
  const secret = createTotpSecret();
  try {
    await db.transaction(async (tx) => {
      // Serialize initial owner creation and challenge issuance across concurrent first visits.
      await tx.execute(sql`select pg_advisory_xact_lock(1960321051, 7331)`);
      const [enrolled] = await tx.select({ id: users.id }).from(users)
        .where(and(eq(users.active, true), eq(users.totpEnabled, true))).limit(1);
      if (enrolled) throw new SetupConflict("Authenticator setup is already complete. Sign in with your code.");

      const owners = await tx.select().from(users).where(eq(users.role, "owner"));
      const activeOwners = owners.filter((owner) => owner.active);
      if (activeOwners.length > 1 || (activeOwners.length === 0 && owners.length > 0)) {
        throw new SetupConflict("Setup needs one unique active owner account. Resolve the existing owner account, then try again.");
      }

      let user = activeOwners[0];
      if (!user) {
        const [created] = await tx.insert(users).values({
          email: `owner-${randomUUID()}@setup.invalid`,
          name: "Store Owner",
          passwordHash: await bcrypt.hash(randomBytes(48).toString("base64url"), 12),
          role: "owner",
          active: true,
        }).returning();
        user = created;
      }

      if (previousToken) await tx.delete(adminMfaChallenges).where(eq(adminMfaChallenges.tokenHash, hashToken(previousToken)));
      await tx.delete(adminMfaChallenges).where(lte(adminMfaChallenges.expiresAt, new Date()));
      await tx.insert(adminMfaChallenges).values({
        userId: user.id,
        tokenHash: hashToken(token),
        purpose: "setup",
        pendingSecret: encryptTotpSecret(secret),
        expiresAt: new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000),
      });
    });
  } catch (error) {
    if (error instanceof SetupConflict) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json({ error: "Could not start authenticator setup." }, { status: 503 });
  }

  cookieStore.set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth",
    maxAge: CHALLENGE_TTL_SECONDS,
  });
  attempts.set(ip, current && now - current.start < 600_000 ? { count: current.count + 1, start: current.start } : { count: 1, start: now });
  return NextResponse.json({ secret, account: "YASOÉ Admin" });
}
