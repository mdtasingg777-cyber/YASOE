import { createHash } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { cartItems, carts, couponCategories, couponProducts, coupons, customers, inventory, orderItems, orders, productCategories, products, productImages, productVariants, websiteSettings } from "@/db/schema";
import { db } from "@/lib/db";
import { CART_COOKIE } from "@/lib/cart-session";
import { originAllowed } from "@/lib/auth";
import { orderSchema } from "@/lib/validation";
import { calculateCouponDiscount, createOrderReference, lineTotal, makeWhatsAppUrl, orderMessage, validateVariantSelection } from "@/lib/commerce";

const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
const tokenPattern = /^[a-f0-9]{64}$/i;

async function responseForSavedOrder(order: typeof orders.$inferSelect) {
  if (!db) throw new Error("Database unavailable");
  const [[savedCustomer], savedItems, [whatsappSetting]] = await Promise.all([
    db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1),
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db.select().from(websiteSettings).where(eq(websiteSettings.key, "whatsapp")).limit(1),
  ]);
  if (!savedCustomer) throw new Error("Saved order details could not be loaded.");
  const whatsapp = typeof whatsappSetting?.value === "string" ? whatsappSetting.value : "";
  if (!whatsapp) throw new Error("The store WhatsApp number is not configured in Neon.");
  const message = orderMessage({
    reference: order.reference, name: savedCustomer.name, phone: savedCustomer.phone,
    address: savedCustomer.address || "", district: savedCustomer.district || "", area: savedCustomer.area || "",
    notes: order.notes || undefined,
    items: savedItems.map(item => ({ name: item.productName, sku: item.sku, size: item.size || undefined, colour: item.colour || undefined, quantity: item.quantity, unitPrice: Number(item.unitPrice), total: Number(item.lineTotal) })),
    subtotal: Number(order.subtotal), discount: Number(order.discount), delivery: Number(order.delivery), total: Number(order.total), couponCode: order.couponCode || undefined,
  });
  return {
    reference: order.reference, message,
whatsappUrl: makeWhatsAppUrl(message, whatsapp),
    total: Number(order.total), subtotal: Number(order.subtotal), discount: Number(order.discount), delivery: Number(order.delivery),
    couponCode: order.couponCode || undefined, deliveryConfigured: Number(order.delivery) > 0,
  };
}

export async function POST(request: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Order checkout is not available yet. Please contact YASOÉ on WhatsApp." }, { status: 503 });
  const rawToken = request.cookies.get(CART_COOKIE)?.value;
  if (!rawToken || !tokenPattern.test(rawToken)) return NextResponse.json({ error: "Your saved bag has expired. Please refresh and try again." }, { status: 401 });
  const [cart] = await db.select().from(carts).where(and(eq(carts.tokenHash, hashToken(rawToken)), gt(carts.expiresAt, new Date()))).limit(1);
  if (!cart) return NextResponse.json({ error: "Your saved bag has expired. Please refresh and try again." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Please check the details and try again." }, { status: 400 }); }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please complete all required fields and accept the order terms.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  const { customer, idempotencyKey } = parsed.data;
  const couponCode = parsed.data.couponCode?.trim().toUpperCase() || undefined;

  const [prior] = await db.select().from(orders).where(and(eq(orders.cartId, cart.id), eq(orders.idempotencyKey, idempotencyKey))).limit(1);
  if (prior) {
    try { return NextResponse.json(await responseForSavedOrder(prior)); }
    catch { return NextResponse.json({ error: "The saved request could not be loaded. Please contact YASOÉ with your order reference." }, { status: 503 }); }
  }

  try {
    const transactionResult = await db.transaction(async tx => {
      const [lockedCart] = await tx.select().from(carts).where(eq(carts.id, cart.id)).for("update").limit(1);
      if (!lockedCart) throw new Error("Your saved bag has expired. Please refresh and try again.");
      const [createdByConcurrentRequest] = await tx.select().from(orders).where(and(eq(orders.cartId, cart.id), eq(orders.idempotencyKey, idempotencyKey))).limit(1);
      if (createdByConcurrentRequest) return { priorOrder: createdByConcurrentRequest };
      if (lockedCart.checkoutKey !== idempotencyKey) throw new Error("Your bag changed. Refresh checkout and submit the updated bag.");

      const savedCartItems = await tx.select().from(cartItems).where(eq(cartItems.cartId, cart.id)).limit(31);
      if (!savedCartItems.length) throw new Error("Your bag is empty.");
      if (savedCartItems.length > 30) throw new Error("Your bag has too many different options. Please contact YASOÉ for help.");
      const orderLines: Array<{ productId: string; variantId: string; name: string; sku: string; size?: string; colour?: string; quantity: number; unitPrice: number; listPrice: number; total: number; imageUrl: string }> = [];

      for (const item of savedCartItems) {
        const [product] = await tx.select().from(products).where(and(eq(products.id, item.productId), eq(products.status, "published"), isNull(products.deletedAt))).limit(1);
        if (!product) throw new Error("A piece in your bag is no longer available. Please refresh your bag.");
        const [option] = await tx.select({ variant: productVariants, stock: inventory.available })
          .from(productVariants).innerJoin(inventory, eq(inventory.variantId, productVariants.id))
          .where(and(eq(productVariants.id, item.variantId), eq(productVariants.productId, product.id), eq(productVariants.active, true))).limit(1);
        if (!option) throw new Error(`${product.name}: selected option is unavailable or stock has changed.`);
        validateVariantSelection({ productId: product.id, variantProductId: option.variant.productId, quantity: item.quantity, stock: option.stock });
        const price = Number(option.variant.price ?? product.price);
        const listPrice = Math.max(price, Number(product.compareAtPrice ?? price));
        const [image] = await tx.select().from(productImages).where(eq(productImages.productId, product.id)).orderBy(desc(productImages.primary), asc(productImages.sortOrder)).limit(1);
        orderLines.push({ productId: product.id, variantId: option.variant.id, name: product.name, sku: option.variant.sku || product.sku, size: option.variant.size || undefined, colour: option.variant.colour || undefined, quantity: item.quantity, unitPrice: price, listPrice, total: lineTotal(price, item.quantity), imageUrl: option.variant.imageUrl || image?.url || "" });
      }

      const subtotal = orderLines.reduce((sum, item) => sum + lineTotal(item.listPrice, item.quantity), 0);
      const currentSubtotal = orderLines.reduce((sum, item) => sum + item.total, 0);
      const intrinsicDiscount = subtotal - currentSubtotal;
      let couponDiscount = 0;
      if (couponCode) {
        const [coupon] = await tx.select().from(coupons).where(and(eq(coupons.code, couponCode), eq(coupons.active, true))).limit(1);
        if (!coupon) throw new Error("That discount code is not valid or is currently inactive.");
        const now = new Date();
        if (coupon.startsAt && coupon.startsAt > now) throw new Error("That discount code is not active yet.");
        if (coupon.expiresAt && coupon.expiresAt < now) throw new Error("That discount code has expired.");
        if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) throw new Error("That discount code has reached its usage limit.");
        if (coupon.minimumOrder && currentSubtotal < Number(coupon.minimumOrder)) throw new Error(`A minimum order of ৳${Number(coupon.minimumOrder).toLocaleString("en-BD")} is required for that code.`);
        const productScope = (await tx.select({ id: couponProducts.productId }).from(couponProducts).where(eq(couponProducts.couponId, coupon.id))).map(row => row.id);
        const categoryScope = (await tx.select({ id: couponCategories.categoryId }).from(couponCategories).where(eq(couponCategories.couponId, coupon.id))).map(row => row.id);
        let eligible = orderLines;
        if (productScope.length || categoryScope.length) {
          const productMatches = new Set(productScope);
          const categoryMatches = new Set(categoryScope.length ? (await tx.select({ productId: productCategories.productId }).from(productCategories).where(inArray(productCategories.categoryId, categoryScope))).map(row => row.productId) : []);
          eligible = orderLines.filter(item => productMatches.has(item.productId) || categoryMatches.has(item.productId));
          if (!eligible.length) throw new Error("That discount code does not apply to the selected pieces.");
        }
        couponDiscount = calculateCouponDiscount(coupon.kind as "percentage" | "fixed", Number(coupon.amount), eligible.reduce((sum, item) => sum + item.total, 0));
      }

      const discount = intrinsicDiscount + couponDiscount;
      const deliveryKey = customer.district.toLowerCase() === "dhaka" ? "deliveryDhaka" : "deliveryNationwide";
      const [deliverySetting] = await tx.select().from(websiteSettings).where(eq(websiteSettings.key, deliveryKey)).limit(1);
      const [whatsappSetting] = await tx.select().from(websiteSettings).where(eq(websiteSettings.key, "whatsapp")).limit(1);
      const whatsapp = typeof whatsappSetting?.value === "string" ? whatsappSetting.value : "";
      if (!whatsapp) throw new Error("The store WhatsApp number is not configured in Neon.");
      const delivery = typeof deliverySetting?.value === "number" ? deliverySetting.value : 0;
      const total = currentSubtotal - couponDiscount + delivery;
      let [savedCustomer] = await tx.select().from(customers).where(eq(customers.phone, customer.phone)).limit(1);
      if (savedCustomer) {
        [savedCustomer] = await tx.update(customers).set({ name: customer.name, address: customer.address, district: customer.district, area: customer.area, updatedAt: new Date() }).where(eq(customers.id, savedCustomer.id)).returning();
      } else {
        [savedCustomer] = await tx.insert(customers).values({ name: customer.name, phone: customer.phone, address: customer.address, district: customer.district, area: customer.area }).returning();
      }

      const reference = createOrderReference(new Date(), crypto.randomUUID().slice(0, 5).toUpperCase());
      const [order] = await tx.insert(orders).values({
        reference, customerId: savedCustomer.id, cartId: cart.id, status: "pending_whatsapp", paymentStatus: "unpaid",
        subtotal: subtotal.toFixed(2), discount: discount.toFixed(2), delivery: delivery.toFixed(2), total: total.toFixed(2),
        couponCode: couponCode || null, idempotencyKey, notes: customer.notes || null, termsAcknowledgedAt: new Date(),
      }).returning();
      await tx.insert(orderItems).values(orderLines.map(item => ({
        orderId: order.id, productId: item.productId, variantId: item.variantId, productName: item.name, sku: item.sku,
        size: item.size || null, colour: item.colour || null, quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2), lineTotal: item.total.toFixed(2), imageUrl: item.imageUrl,
      })));
      const message = orderMessage({ reference, name: customer.name, phone: customer.phone, address: customer.address, district: customer.district, area: customer.area, notes: customer.notes, items: orderLines, subtotal, discount, delivery, total, couponCode });
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      await tx.update(carts).set({ checkoutKey: crypto.randomUUID(), updatedAt: new Date() }).where(eq(carts.id, cart.id));
      return {
        result: { reference, message, whatsappUrl: makeWhatsAppUrl(message, whatsapp), total, subtotal, discount, delivery, couponCode, deliveryConfigured: typeof deliverySetting?.value === "number" },
      };
    });

    if ("priorOrder" in transactionResult && transactionResult.priorOrder) return NextResponse.json(await responseForSavedOrder(transactionResult.priorOrder));
    if (!("result" in transactionResult)) throw new Error("Order request result was missing.");
    return NextResponse.json(transactionResult.result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "We couldn't create the request. Please try again.";
    const status = message.includes("expired") ? 401 : message.includes("stock") || message.includes("changed") ? 409 : message.includes("empty") ? 400 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
