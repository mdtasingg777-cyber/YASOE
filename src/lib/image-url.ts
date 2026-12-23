const DATABASE_IMAGE_PATH = /^\/api\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSupportedImageUrl(value: string) {
  return DATABASE_IMAGE_PATH.test(value);
}
