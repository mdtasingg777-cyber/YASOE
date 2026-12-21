import { describe, expect, it } from "vitest";
import { isSupportedImageUrl } from "@/lib/image-url";

describe("supported image URLs", () => {
  it("accepts Neon-backed image routes and existing Cloudinary assets", () => {
    expect(isSupportedImageUrl("/api/images/2e80b640-4ff4-4ac8-8449-fb2f1c61e432")).toBe(true);
    expect(isSupportedImageUrl("https://res.cloudinary.com/example/image/upload/coat.jpg")).toBe(true);
  });

  it("rejects insecure, malformed, and unsupported image URLs", () => {
    expect(isSupportedImageUrl("http://res.cloudinary.com/example.jpg")).toBe(false);
    expect(isSupportedImageUrl("https://example.com/coat.jpg")).toBe(false);
    expect(isSupportedImageUrl("/api/images/not-a-uuid")).toBe(false);
    expect(isSupportedImageUrl("/api/images/2e80b640-4ff4-4ac8-8449-fb2f1c61e432/extra")).toBe(false);
    expect(isSupportedImageUrl("not a URL")).toBe(false);
  });
});
