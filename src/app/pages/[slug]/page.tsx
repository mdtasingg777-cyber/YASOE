import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { pages, websiteSettings } from "@/db/schema";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!db) return { title: "Page unavailable" };
  const [page] = await db.select().from(pages).where(eq(pages.slug, slug)).limit(1);
  if (!page?.published) return { title: "Page not found", alternates: { canonical: `/pages/${slug}` } };
  return { title: page.seoTitle || page.title, description: page.seoDescription || undefined, alternates: { canonical: `/pages/${slug}` } };
}

export default async function CmsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!db) notFound();
  const [page] = await db.select().from(pages).where(eq(pages.slug, slug)).limit(1);
  if (!page?.published) notFound();
  const [whatsappSetting] = await db.select().from(websiteSettings).where(eq(websiteSettings.key, "whatsapp")).limit(1);
  const whatsapp = typeof whatsappSetting?.value === "string" ? whatsappSetting.value : "";
  return <article className="policy-page page-shell">
    <p className="eyebrow">YASOÉ · CLIENT CARE</p><h1>{page.title}</h1>
    <div className="policy-copy">{page.content}</div>
    {page.contentBn && <section className="policy-bengali" lang="bn"><p className="eyebrow">বাংলা</p><h2>{page.title}</h2><div>{page.contentBn}</div></section>}
    {whatsapp && <a className="text-link" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Speak with our team <ArrowUpRight size={15}/></a>}
  </article>;
}
