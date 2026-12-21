import { describe, expect, it } from "vitest";
import { createTotpSecret, decryptTotpSecret, encryptTotpSecret, matchingTotpStep, totpSetupUri, verifyTotp } from "@/lib/totp";

describe("admin time-based one-time passwords", () => {
  it("accepts the RFC 6238 SHA-1 test code and rejects malformed codes", () => {
    const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(verifyTotp(rfcSecret, "287082", 59_000)).toBe(true);
    expect(matchingTotpStep(rfcSecret, "287082", 59_000)).toBe(1);
    expect(verifyTotp(rfcSecret, "287083", 59_000)).toBe(false);
    expect(verifyTotp(rfcSecret, "28708", 59_000)).toBe(false);
  });

  it("generates a base32 secret and an authenticator-compatible setup URI", () => {
    const secret = createTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    expect(totpSetupUri("admin@example.com", secret)).toContain("otpauth://totp/");
    expect(totpSetupUri("admin@example.com", secret)).toContain(`secret=${secret}`);
    expect(totpSetupUri("admin@example.com", secret)).toContain("digits=6&period=30");
  });

  it("encrypts authenticator secrets at rest and refuses tampering", () => {
    const previous = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough-for-encryption";
    try {
      const ciphertext = encryptTotpSecret("JBSWY3DPEHPK3PXP");
      expect(ciphertext).not.toContain("JBSWY3DPEHPK3PXP");
      expect(decryptTotpSecret(ciphertext)).toBe("JBSWY3DPEHPK3PXP");
      const parts = ciphertext.split(".");
      parts[3] = `${parts[3][0] === "A" ? "B" : "A"}${parts[3].slice(1)}`;
      expect(() => decryptTotpSecret(parts.join("."))).toThrow();
    } finally {
      if (previous === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = previous;
    }
  });
});
