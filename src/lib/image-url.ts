const LEGACY_IMAGE_HOST = "res.cloudinary.com";
const DATABASE_IMAGE_PATH = /^\/api\/images\/[0-9a-f-]{36}$/i;

export function isSupportedImageUrl(value: string) {
  if (DATABASE_IMAGE_PATH.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === LEGACY_IMAGE_HOST;
  } catch {
    return false;
  }
}
