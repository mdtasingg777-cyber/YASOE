import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";

export async function GET() {
  if (!db) return NextResponse.json({ hasAuthenticator: false, setupAvailable: false }, { status: 503 });
  const activeUsers = await db.select({ id: users.id, enrolled: users.totpEnabled }).from(users).where(eq(users.active, true));
  const owners = await db.select({ id: users.id, active: users.active }).from(users).where(eq(users.role, "owner"));
  const hasAuthenticator = activeUsers.some((user) => user.enrolled);
  const singleActiveOwner = owners.length === 1 && owners[0].active;
  const noExistingOwner = owners.length === 0;
  const setupAvailable = !hasAuthenticator && (singleActiveOwner || noExistingOwner);
  return NextResponse.json({ hasAuthenticator, setupAvailable });
}
