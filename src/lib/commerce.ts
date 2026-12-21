export const OFFICIAL_WHATSAPP = "8801353257975";
export const formatBDT = (value: number | string) => `৳${Number(value).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
export function percentOff(original: number, current: number) {
  if (!Number.isFinite(original) || original <= current || current < 0) return 0;
  return Math.round((1 - current / original) * 100);
}
export function makeWhatsAppUrl(message: string, phone = OFFICIAL_WHATSAPP) {
  const digits = phone.replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(digits)) throw new Error("WhatsApp number must be in international digits-only format");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
export function lineTotal(unitPrice: number, quantity: number) {
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isInteger(quantity) || quantity < 1) throw new Error("Invalid price or quantity");
  return Math.round((unitPrice * quantity + Number.EPSILON) * 100) / 100;
}
export function createOrderReference(now = new Date(), entropy = Math.random().toString(36).slice(2, 7).toUpperCase()) {
  const y = now.getFullYear();
  return `YSO-${y}-${entropy.padEnd(5, "0").slice(0, 5)}`;
}
export const orderMessage = (order: { reference: string; name: string; phone: string; address: string; district: string; area: string; notes?: string; items: Array<{ name: string; sku: string; size?: string; colour?: string; quantity: number; unitPrice: number; total: number }>; subtotal: number; discount: number; delivery: number; total: number; couponCode?:string }) => [
  "YASOÉ — NEW ORDER REQUEST", `Order Reference: ${order.reference}`, "", "Customer Information:", `Name: ${order.name}`, `Phone: ${order.phone}`, `Address: ${order.address}`, `District: ${order.district}`, `Area: ${order.area}`, "", "ORDER DETAILS:",
  ...order.items.flatMap((item, i) => [`${i + 1}. Product: ${item.name}`, `   SKU: ${item.sku}`, `   Size: ${item.size || "Not selected"}`, `   Colour: ${item.colour || "Not selected"}`, `   Quantity: ${item.quantity}`, `   Unit Price: ${formatBDT(item.unitPrice)}`, `   Total: ${formatBDT(item.total)}`, ""]),
  "ORDER SUMMARY:", ...(order.couponCode?[`Coupon: ${order.couponCode}`]:[]), `Subtotal: ${formatBDT(order.subtotal)}`, `Discount: ${formatBDT(order.discount)}`, `Delivery: ${order.delivery ? formatBDT(order.delivery) : "To be confirmed"}`, `Total Estimated Amount: ${formatBDT(order.total)}`, "", "Payment:", "Please confirm payment instructions through WhatsApp.", "", "Additional Notes:", order.notes || "None", "", "I would like to confirm this order with YASOÉ."
].join("\n");
export function calculateCouponDiscount(kind: "percentage" | "fixed", amount: number, eligibleSubtotal: number) {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(eligibleSubtotal) || eligibleSubtotal < 0) throw new Error("Invalid coupon inputs");
  if (kind === "percentage" && amount > 100) throw new Error("Percentage coupons cannot exceed 100%");
  const raw = kind === "percentage" ? eligibleSubtotal * amount / 100 : Math.min(eligibleSubtotal, amount);
  return Math.round((raw + Number.EPSILON) * 100) / 100;
}
export function validateVariantSelection(input: { productId: string; variantProductId: string; quantity: number; stock: number }) {
  if (input.productId !== input.variantProductId) throw new Error("Selected option does not belong to this piece.");
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 10) throw new Error("Quantity must be between one and ten.");
  if (!Number.isInteger(input.stock) || input.stock < input.quantity) throw new Error("Selected option is unavailable or stock has changed.");
  return true;
}
