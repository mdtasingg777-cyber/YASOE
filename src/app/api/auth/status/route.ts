import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";

export async function GET() {
  if (!db) return NextResponse.json({ hasAuthenticator: false, setupAvailable: false }, { status: 503 });
  const activeUsers = await db.select({ id: users.id, enrolled: users.totpEnabled }).from(users).where(eq(users.active, true));
  const activeOwners = await db.select({ id: users.id, enrolled: users.totpEnabled }).from(users)
    .where(and(eq(users.active, true), eq(users.role, "owner")));
  const hasAuthenticator = activeUsers.some((user) => user.enrolled);
  const setupAvailable = !hasAuthenticator && activeOwners.length === 1;
  return NextResponse.json({ hasAuthenticator, setupAvailable });
}
