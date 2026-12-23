"use client";
import { Swatch } from "@/components/swatch";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart, cartKey } from "@/components/cart-context";
import { formatBDT } from "@/lib/commerce";

export default function CartPage() {
  const { items, subtotal, setQuantity, remove, ready, error } = useCart();
  if (!ready) return <div className="page-shell"><p className="admin-muted">Loading your bag from the store…</p></div>;
  if (!items.length) return <div className="page-shell"><div className="shop-empty cart-empty">
    <ShoppingBag size={28} strokeWidth={1}/><p className="eyebrow">YOUR YASOÉ BAG</p><h1>A little room for something considered.</h1>
    <p>{error || "Your bag is currently empty. Explore the collection when you’re ready."}</p>
    <Link className="button button-dark" href="/shop">Discover the collection <ArrowRight size={16}/></Link>
  </div></div>;
  return <div className="page-shell cart-page">
    <p className="eyebrow">YOUR YASOÉ BAG</p><h1>Your bag <span>({items.length} {items.length === 1 ? "piece" : "pieces"})</span></h1>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="cart-layout"><div className="cart-lines">{items.map(item => <article className="cart-line" key={cartKey(item)}>
      <Link className="cart-thumb" href={`/product/${item.slug}`}>{item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="105px"/> : <span>YASOÉ</span>}</Link>
      <div className="cart-line-info"><Link href={`/product/${item.slug}`}><h2>{item.name}</h2></Link><p>SKU {item.sku}</p>
        {item.size && <p>Size · {item.size}</p>}{item.colour && <p className="line-colour"><Swatch name={item.colour} hex={item.colourHex}/>Colour · {item.colour}</p>}
        {item.stock < item.quantity && <p className="form-error">Only {item.stock} currently available. Update quantity to continue.</p>}
        <div className="cart-controls"><div className="quantity-control">
          <button aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => void setQuantity(item.variantId, item.quantity - 1)}><Minus size={13}/></button>
          <span>{item.quantity}</span>
          <button aria-label="Increase quantity" disabled={item.quantity >= Math.min(item.stock, 10)} onClick={() => void setQuantity(item.variantId, item.quantity + 1)}><Plus size={13}/></button>
        </div><button className="remove-button" onClick={() => void remove(item.variantId)}><Trash2 size={14}/> Remove</button></div>
      </div><strong className="cart-line-total">{formatBDT(item.price * item.quantity)}</strong>
    </article>)}</div><aside className="cart-summary"><p className="eyebrow">ORDER SUMMARY</p>
      <div className="summary-row"><span>Subtotal</span><strong>{formatBDT(subtotal)}</strong></div><div className="summary-row"><span>Delivery</span><span>Confirmed by our team</span></div>
      <p className="summary-note">Your delivery charge and final total will be confirmed by our team on WhatsApp before the order is confirmed.</p>
      <Link className="button button-dark full-button" href="/checkout">Continue to checkout <ArrowRight size={16}/></Link><Link className="continue-link" href="/shop">Continue exploring</Link>
    </aside></div>
  </div>;
}
