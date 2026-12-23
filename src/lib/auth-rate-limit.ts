import { createHash } from "node:crypto";
import { eq, lte, sql } from "drizzle-orm";
import { authRateLimits } from "@/db/schema";
import { db } from "@/lib/db";

const keyFor = (scope: string, ip: string) => createHash("sha256")
  .update(`${process.env.SESSION_SECRET || "development-only"}:${scope}:${ip}`)
  .digest("hex");

export async function consumeAuthAttempt(scope: string, ip: string, limit: number, windowMs = 10 * 60_000) {
  if (!db) throw new Error("Database unavailable");
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowMs);
  const key = keyFor(scope, ip);
  await db.delete(authRateLimits).where(lte(authRateLimits.windowStartedAt, cutoff));
  const [record] = await db.insert(authRateLimits).values({ key, attempts: 1, windowStartedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: authRateLimits.key,
      set: {
        attempts: sql`case when ${authRateLimits.windowStartedAt} <= ${cutoff.toISOString()}::timestamptz then 1 else least(${authRateLimits.attempts} + 1, ${limit + 1}) end`,
        windowStartedAt: sql`case when ${authRateLimits.windowStartedAt} <= ${cutoff.toISOString()}::timestamptz then ${now.toISOString()}::timestamptz else ${authRateLimits.windowStartedAt} end`,
        updatedAt: now,
      },
    }).returning({ attempts: authRateLimits.attempts });
  return { limited: record.attempts > limit, key };
}

export async function clearAuthAttempts(key: string) {
  if (!db) return;
  await db.delete(authRateLimits).where(eq(authRateLimits.key, key));
}
