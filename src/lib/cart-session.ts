import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { carts } from "@/db/schema";
import { db } from "@/lib/db";

export const CART_COOKIE = "yasoe_cart";
export const CART_TTL_SECONDS = 60 * 60 * 24 * 30;
const tokenPattern = /^[a-f0-9]{64}$/i;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function getOrCreateCart(rawToken?: string) {
  if (!db) throw new Error("Database unavailable");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CART_TTL_SECONDS * 1000);
  await db.delete(carts).where(lte(carts.expiresAt, now));
  if (rawToken && tokenPattern.test(rawToken)) {
    const [existing] = await db.select().from(carts).where(and(
      eq(carts.tokenHash, hashToken(rawToken)),
      gt(carts.expiresAt, now),
    )).limit(1);
    if (existing) {
      const [refreshed] = await db.update(carts).set({ expiresAt, updatedAt: now }).where(eq(carts.id, existing.id)).returning();
      return { cart: refreshed, token: rawToken };
    }
  }

  const token = randomBytes(32).toString("hex");
  const [cart] = await db.insert(carts).values({ tokenHash: hashToken(token), expiresAt }).returning();
  return { cart, token };
}
