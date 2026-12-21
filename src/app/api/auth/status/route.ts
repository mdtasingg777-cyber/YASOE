import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";

export async function GET() {
  if (!db) return NextResponse.json({ hasAuthenticator: false, setupAvailable: false }, { status: 503 });
  const activeUsers = await db.select({ id: users.id, enrolled: users.totpEnabled }).from(users).where(eq(users.active, true));
  const hasAuthenticator = activeUsers.some((user) => user.enrolled);
  const setupAvailable = !hasAuthenticator && activeUsers.length === 1;
  return NextResponse.json({ hasAuthenticator, setupAvailable });
}
