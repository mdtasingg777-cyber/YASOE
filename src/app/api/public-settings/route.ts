import { NextResponse } from "next/server";
import { websiteSettings } from "@/db/schema";
import { db } from "@/lib/db";

const publicKeys = ["brandName", "tagline", "phone", "whatsapp", "email", "address", "facebook", "instagram"] as const;

export async function GET() {
  if (!db) return NextResponse.json({ error: "Store settings are unavailable until Neon is configured." }, { status: 503 });
  try {
    const settingsRows = await db.select().from(websiteSettings);
    const values = Object.fromEntries(settingsRows.map(row => [row.key, row.value]));
    const homepage = values.homepage && typeof values.homepage === "object" ? values.homepage as Record<string, unknown> : {};
    const result = Object.fromEntries(publicKeys.flatMap(key => typeof values[key] === "string" ? [[key, values[key]]] : []));
    const announcement = typeof values.announcement === "string" ? values.announcement : homepage.announcement;
    return NextResponse.json({ ...result, ...(typeof announcement === "string" ? { announcement } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Store settings could not be loaded from Neon." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
