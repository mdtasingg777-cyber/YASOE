"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { productId: string; slug: string; variantId: string; name: string; sku: string; imageUrl: string; price: number; quantity: number; size?: string; colour?: string; colourHex?: string; stock: number };
type CartData = { items: CartItem[]; checkoutKey: string };
type CartContextType = CartData & {
  count: number; subtotal: number; ready: boolean; error: string;
  add: (item: Pick<CartItem, "variantId" | "quantity">) => Promise<void>;
  setQuantity: (variantId: string, quantity: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
  clear: () => Promise<void>;
};
const CartContext = createContext<CartContextType | null>(null);

async function requestCart(method = "GET", body?: unknown): Promise<CartData> {
  const response = await fetch("/api/cart", {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    cache: "no-store",
    credentials: "same-origin",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Your bag could not be loaded.");
  return { items: Array.isArray(data.items) ? data.items : [], checkoutKey: data.checkoutKey };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CartData>({ items: [], checkoutKey: "" });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    requestCart().then((fresh) => { if (active) setData(fresh); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Your bag could not be loaded."); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const mutate = useCallback(async (method: string, body?: unknown) => {
    try {
      const fresh = await requestCart(method, body);
      setData(fresh);
      setError("");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Your bag could not be updated.";
      setError(message);
      throw new Error(message);
    }
  }, []);

  const value = useMemo<CartContextType>(() => ({
    ...data,
    ready,
    error,
    count: data.items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: data.items.reduce((sum, item) => sum + item.quantity * item.price, 0),
    add: (item) => mutate("POST", item),
    setQuantity: (variantId, quantity) => mutate("PATCH", { variantId, quantity }),
    remove: (variantId) => mutate("DELETE", { variantId }),
    clear: () => mutate("DELETE", {}),
  }), [data, ready, error, mutate]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
};
export const cartKey = (item: CartItem) => `${item.productId}:${item.variantId}`;
