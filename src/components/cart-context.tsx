"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
export type CartItem = { productId: string; slug:string; variantId?: string; name: string; sku: string; imageUrl: string; price: number; quantity: number; size?: string; colour?: string; stock: number };
type CartContextType = { items: CartItem[]; count: number; subtotal: number; add: (item: CartItem) => void; setQuantity: (key: string, quantity: number) => void; remove: (key: string) => void; clear: () => void };
const CartContext = createContext<CartContextType | null>(null);
const key = (i: CartItem) => `${i.productId}:${i.variantId || "base"}`;
export function CartProvider({ children }: { children: React.ReactNode }) {
 const [items, setItems] = useState<CartItem[]>([]); const [ready, setReady] = useState(false);
 useEffect(() => { try { const data = localStorage.getItem("yasoe-cart"); if (data) setItems(JSON.parse(data)); } catch {} setReady(true); }, []);
 useEffect(() => { if (ready) localStorage.setItem("yasoe-cart", JSON.stringify(items)); }, [items, ready]);
 const value = useMemo<CartContextType>(() => ({ items, count: items.reduce((n, i) => n + i.quantity, 0), subtotal: items.reduce((n, i) => n + i.quantity * i.price, 0),
 add: (item) => setItems(current => { const found = current.find(i => key(i) === key(item)); if (found) return current.map(i => key(i) === key(item) ? { ...i, quantity: Math.min(i.quantity + item.quantity, i.stock) } : i); return [...current, item]; }),
 setQuantity: (k, quantity) => setItems(current => current.map(i => key(i) === k ? { ...i, quantity: Math.min(i.stock, Math.max(1, quantity)) } : i)), remove: (k) => setItems(current => current.filter(i => key(i) !== k)), clear: () => setItems([]) }), [items]);
 return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export const useCart = () => { const value = useContext(CartContext); if (!value) throw new Error("useCart must be used inside CartProvider"); return value; };
export const cartKey = key;
