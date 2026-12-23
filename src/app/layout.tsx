import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-context";
import { PublicChrome } from "@/components/public-chrome";
const metadataBase = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : process.env.NODE_ENV === "production" ? undefined : new URL("http://localhost:3000");
export const metadata: Metadata = { ...(metadataBase ? {metadataBase} : {}), title: { default: "YASOÉ — A New Perspective on Fashion", template: "%s — YASOÉ" }, description: "Where timeless luxury meets modern sophistication. Discover the YASOÉ collection, from Dhaka, Bangladesh.", icons: { icon: "/icon.svg" }, alternates:{canonical:"/"}, openGraph: { siteName: "YASOÉ", type: "website", title: "YASOÉ — A New Perspective on Fashion", description: "Where timeless luxury meets modern sophistication." }, twitter: { card: "summary_large_image" } };
export const viewport: Viewport = { themeColor: "#080808", colorScheme: "dark", viewportFit: "cover" };
export default function RootLayout({ children }: Readonly<{children:React.ReactNode}>) { return <html lang="en"><body><CartProvider><PublicChrome>{children}</PublicChrome></CartProvider></body></html> }
