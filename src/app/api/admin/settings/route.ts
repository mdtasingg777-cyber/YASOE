import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminActivityLogs, websiteSettings } from "@/db/schema";
import { db } from "@/lib/db";
import { originAllowed, requireAdmin } from "@/lib/auth";

const settingsSchema = z.object({
  brandName: z.string().trim().min(1).max(100),
  tagline: z.string().max(240),
  phone: z.string().max(32),
  whatsapp: z.string().regex(/^\d{8,15}$/),
  email: z.email(),
  address: z.string().max(500),
  facebook: z.url(),
  instagram: z.url(),
  announcement: z.string().max(200),
  deliveryDhaka: z.number().nonnegative().nullable(),
  deliveryNationwide: z.number().nonnegative().nullable(),
  stockPolicy: z.enum(["confirmed", "processing"]),
});

export async function GET() {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  const rows = await db.select().from(websiteSettings);
  return NextResponse.json({ settings: Object.fromEntries(rows.map(row => [row.key, row.value])) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: NextRequest) {
  const user = await requireAdmin(["owner"]);
  if (!user) return NextResponse.json({ error: "Only the owner can manage website settings." }, { status: 403 });
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  const input = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Please review the settings and try again." }, { status: 400 });

  try {
    await db.transaction(async tx => {
      const now = new Date();
      for (const [key, value] of Object.entries(input.data)) {
        await tx.insert(websiteSettings).values({ key, value, updatedBy: user.id, updatedAt: now })
          .onConflictDoUpdate({ target: websiteSettings.key, set: { value, updatedBy: user.id, updatedAt: now } });
      }
      const [homepage] = await tx.select().from(websiteSettings).where(eq(websiteSettings.key, "homepage")).limit(1);
      if (homepage?.value && typeof homepage.value === "object") {
        const next = { ...(homepage.value as Record<string, unknown>), announcement: input.data.announcement };
        await tx.update(websiteSettings).set({ value: next, updatedBy: user.id, updatedAt: now }).where(eq(websiteSettings.key, "homepage"));
      }
      await tx.insert(adminActivityLogs).values({ actorId: user.id, action: "settings.update", recordType: "settings", metadata: { keys: Object.keys(input.data) } });
    });
    return NextResponse.json({ settings: input.data });
  } catch {
    return NextResponse.json({ error: "Settings could not be saved to Neon." }, { status: 503 });
  }
}
