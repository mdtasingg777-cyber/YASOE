import { describe, expect, it } from "vitest";
import { orderSchema } from "@/lib/validation";

const validOrderRequest = {
  customer: {
    name: "Test Customer",
    phone: "01355555555",
    address: "10 Example Road",
    district: "Dhaka",
    area: "Badda",
  },
  idempotencyKey: "08dcb470-bd99-4e3d-9d61-816a2f29f157",
  acceptedTerms: true,
};

describe("database-backed checkout request validation", () => {
  it("accepts customer details and the persisted cart checkout key without trusting client product data", () => {
    expect(orderSchema.safeParse(validOrderRequest).success).toBe(true);
  });

  it("requires explicit terms acknowledgement", () => {
    expect(orderSchema.safeParse({ ...validOrderRequest, acceptedTerms: false }).success).toBe(false);
  });

  it("rejects client-supplied cart lines so Neon cart contents stay authoritative", () => {
    expect(orderSchema.safeParse({ ...validOrderRequest, items: [{ productId: "x", quantity: 5 }] }).success).toBe(false);
  });
});
