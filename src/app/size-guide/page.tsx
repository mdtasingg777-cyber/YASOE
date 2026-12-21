import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Size guidance",
  description: "How to find the size and measurements for a YASOÉ piece.",
  alternates: { canonical: "/size-guide" },
};

export default function SizeGuidePage() {
  return (
    <main className="page-shell editorial-page size-guide-page">
      <p className="eyebrow">YASOÉ · CLIENT CARE</p>
      <h1>Find your considered fit.</h1>
      <p>Fit and measurements are specific to each piece. Please refer to the product details for any measurements provided, and contact our team before ordering if you would like help choosing an option.</p>
      <Link className="button button-dark" href="/contact">Ask us for guidance</Link>
      <Link className="text-link" href="/shop">Return to the collection <span>↗</span></Link>
    </main>
  );
}
