import Link from "next/link";

export default function NotFound() {
  return <div className="shop-empty">
    <div className="empty-symbol">Y</div>
    <h2>We couldn’t find this page</h2>
    <p>The link may be old, or the piece may no longer be available.</p>
    <Link className="button button-dark" href="/shop">View the collection</Link>
  </div>;
}
