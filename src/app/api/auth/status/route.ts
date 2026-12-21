import { NextResponse } from "next/server";
import { and, eq, count } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";

export async function GET() {
  if (!db) return NextResponse.json({ hasAuthenticator: false }, { status: 503 });
  const [result] = await db.select({ total: count() }).from(users)
    .where(and(eq(users.active, true), eq(users.totpEnabled, true)));
  return NextResponse.json({ hasAuthenticator: Number(result?.total || 0) > 0 });
}
