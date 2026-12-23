import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { adminActivityLogs, mediaAssets } from "@/db/schema";
import { db } from "@/lib/db";
import { originAllowed, requireAdmin } from "@/lib/auth";

const maxImageBytes = 3.5 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const allowedSections = new Set(["products", "categories", "homepage"]);

function hasValidImageSignature(data: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimeType === "image/png") return data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/webp") return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  if (mimeType === "image/avif") return data.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(data.toString("ascii", 8, 12));
  return false;
}

export async function POST(request: NextRequest) {
  const user = await requireAdmin(["owner", "administrator"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose a valid image file and try again." }, { status: 400 });
  }
  const file = form.get("file");
  const section = form.get("section");
  if (!(file instanceof File) || typeof section !== "string" || !allowedSections.has(section)) {
    return NextResponse.json({ error: "Choose a valid image file and destination." }, { status: 400 });
  }
  if (!allowedImageTypes.has(file.type)) {
    return NextResponse.json({ error: "Use a JPG, PNG, WebP, or AVIF image." }, { status: 400 });
  }
  if (file.size < 1 || file.size > maxImageBytes) {
    return NextResponse.json({ error: "Image is too large. It must be optimized to under 3.5 MB before upload." }, { status: 413 });
  }

  const data = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(data, file.type)) {
    return NextResponse.json({ error: "The selected file does not appear to be a valid image." }, { status: 400 });
  }
  const sha256 = createHash("sha256").update(data).digest("hex");
  const fileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 255) || "image";

  try {
    const assetId = await db.transaction(async (tx) => {
      const [created] = await tx.insert(mediaAssets).values({
        section,
        mimeType: file.type,
        fileName,
        sizeBytes: data.byteLength,
        sha256,
        data,
        createdBy: user.id,
      }).onConflictDoNothing({ target: mediaAssets.sha256 }).returning({ id: mediaAssets.id });

      if (created) {
        await tx.insert(adminActivityLogs).values({
          actorId: user.id,
          action: "image.upload",
          recordType: "media_asset",
          recordId: created.id,
          metadata: { section, mimeType: file.type, sizeBytes: data.byteLength },
        });
        return created.id;
      }

      const [existing] = await tx.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.sha256, sha256)).limit(1);
      if (!existing) throw new Error("Image was not saved.");
      return existing.id;
    });
    return NextResponse.json({ url: `/api/images/${assetId}` }, { status: 201 });
  } catch (error) {
    console.error("admin-image-upload", error);
    return NextResponse.json({ error: "Could not save this image. Confirm the media-assets migration is applied." }, { status: 500 });
  }
}
