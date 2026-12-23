import { describe, expect, it } from "vitest";
import { isSupportedImageUrl } from "@/lib/image-url";

describe("Neon-backed image URLs", () => {
  it("accepts database image routes", () => {
    expect(isSupportedImageUrl("/api/images/2e80b640-4ff4-4ac8-8449-fb2f1c61e432")).toBe(true);
  });

  it("rejects external, insecure, malformed, and unsupported image URLs", () => {
    expect(isSupportedImageUrl("https://res.cloudinary.com/example/image/upload/coat.jpg")).toBe(false);
    expect(isSupportedImageUrl("http://example.com/coat.jpg")).toBe(false);
    expect(isSupportedImageUrl("https://example.com/coat.jpg")).toBe(false);
    expect(isSupportedImageUrl("/api/images/not-a-uuid")).toBe(false);
    expect(isSupportedImageUrl("/api/images/2e80b640-4ff4-4ac8-8449-fb2f1c61e432/extra")).toBe(false);
    expect(isSupportedImageUrl("not a URL")).toBe(false);
  });
});
