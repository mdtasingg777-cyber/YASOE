import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { mediaAssets } from "@/db/schema";
import { db } from "@/lib/db";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidPattern.test(id)) return new NextResponse(null, { status: 404 });
  if (!db) return new NextResponse(null, { status: 503 });

  const [asset] = await db.select({
    mimeType: mediaAssets.mimeType,
    data: mediaAssets.data,
    sha256: mediaAssets.sha256,
  }).from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  if (!asset) return new NextResponse(null, { status: 404 });

  const etag = `"${asset.sha256}"`;
  const headers = new Headers({
    "Content-Type": asset.mimeType,
    "Content-Length": String(asset.data.byteLength),
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    "ETag": etag,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  if (request.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers });
  return new NextResponse(new Uint8Array(asset.data), { status: 200, headers });
}
