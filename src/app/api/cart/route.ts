import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cartItems, carts, inventory, productImages, products, productVariants } from "@/db/schema";
import { db } from "@/lib/db";
import { CART_COOKIE, CART_TTL_SECONDS, getOrCreateCart } from "@/lib/cart-session";
import { originAllowed } from "@/lib/auth";

const addSchema = z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(10) });
const quantitySchema = z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(10) });

type CartLine = {
  productId: string; slug: string; variantId: string; name: string; sku: string; imageUrl: string;
  price: number; quantity: number; size?: string; colour?: string; colourHex?: string; stock: number;
};

async function loadLines(cartId: string): Promise<CartLine[]> {
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select({
    item: cartItems, product: products, variant: productVariants, stock: inventory.available,
  }).from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
    .where(and(eq(cartItems.cartId, cartId), eq(products.status, "published"), isNull(products.deletedAt), eq(productVariants.active, true)))
    .orderBy(asc(cartItems.createdAt));

  return Promise.all(rows.map(async ({ item, product, variant, stock }) => {
    const [image] = await db!.select({ url: productImages.url }).from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(desc(productImages.primary), asc(productImages.sortOrder)).limit(1);
    return {
      productId: product.id,
      slug: product.slug,
      variantId: variant.id,
      name: product.name,
      sku: variant.sku || product.sku,
      imageUrl: variant.imageUrl || image?.url || "",
      price: Number(variant.price ?? product.price),
      quantity: item.quantity,
      ...(variant.size ? { size: variant.size } : {}),
      ...(variant.colour ? { colour: variant.colour } : {}),
      ...(variant.colourHex ? { colourHex: variant.colourHex } : {}),
      stock: stock ?? 0,
    };
  }));
}

function jsonWithCookie(body: unknown, status: number, token: string) {
  const response = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  response.cookies.set(CART_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CART_TTL_SECONDS,
  });
  return response;
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Your bag could not be updated.";
  const status = message === "Database unavailable" ? 503 : message.includes("stock") || message.includes("available") ? 409 : 400;
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  try {
    const { cart, token } = await getOrCreateCart(request.cookies.get(CART_COOKIE)?.value);
    return jsonWithCookie({ items: await loadLines(cart.id), checkoutKey: cart.checkoutKey }, 200, token);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Select a valid option and quantity." }, { status: 400 });
  try {
    const { cart, token } = await getOrCreateCart(request.cookies.get(CART_COOKIE)?.value);
    await db.transaction(async (tx) => {
      await tx.select({ id: carts.id }).from(carts).where(eq(carts.id, cart.id)).for("update");
      const [choice] = await tx.select({ variant: productVariants, product: products, stock: inventory.available })
        .from(productVariants).innerJoin(products, eq(products.id, productVariants.productId))
        .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
        .where(and(eq(productVariants.id, parsed.data.variantId), eq(productVariants.active, true), eq(products.status, "published"), isNull(products.deletedAt))).limit(1);
      if (!choice) throw new Error("This piece or option is no longer available.");
      const stock = choice.stock ?? 0;
      if (stock < 1) throw new Error("This option is out of stock.");
      const [current] = await tx.select().from(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, parsed.data.variantId))).limit(1);
      const quantity = (current?.quantity ?? 0) + parsed.data.quantity;
      if (quantity > Math.min(stock, 10)) throw new Error("The requested quantity exceeds available stock.");
      if (current) await tx.update(cartItems).set({ quantity, updatedAt: new Date() }).where(eq(cartItems.id, current.id));
      else await tx.insert(cartItems).values({ cartId: cart.id, productId: choice.product.id, variantId: choice.variant.id, quantity });
    });
    const [fresh] = await db.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return jsonWithCookie({ items: await loadLines(cart.id), checkoutKey: fresh.checkoutKey }, 200, token);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  const parsed = quantitySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid option and quantity." }, { status: 400 });
  try {
    const { cart, token } = await getOrCreateCart(request.cookies.get(CART_COOKIE)?.value);
    await db.transaction(async (tx) => {
      await tx.select({ id: carts.id }).from(carts).where(eq(carts.id, cart.id)).for("update");
      const [choice] = await tx.select({ item: cartItems, stock: inventory.available }).from(cartItems)
        .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
        .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, parsed.data.variantId))).limit(1);
      if (!choice) throw new Error("That option is not in your bag.");
      if (parsed.data.quantity > Math.min(choice.stock ?? 0, 10)) throw new Error("The requested quantity exceeds available stock.");
      await tx.update(cartItems).set({ quantity: parsed.data.quantity, updatedAt: new Date() }).where(eq(cartItems.id, choice.item.id));
    });
    const [fresh] = await db.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return jsonWithCookie({ items: await loadLines(cart.id), checkoutKey: fresh.checkoutKey }, 200, token);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await originAllowed())) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  try {
    const { cart, token } = await getOrCreateCart(request.cookies.get(CART_COOKIE)?.value);
    const payload = await request.json().catch(() => ({}));
    const parsed = z.object({ variantId: z.uuid().optional() }).safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: "Invalid bag item." }, { status: 400 });
    if (parsed.data.variantId) {
      await db.delete(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, parsed.data.variantId)));
    } else {
      await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    }
    const [fresh] = await db.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return jsonWithCookie({ items: await loadLines(cart.id), checkoutKey: fresh.checkoutKey }, 200, token);
  } catch (error) {
    return errorResponse(error);
  }
}
