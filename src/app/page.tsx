import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { getCategories, getProducts } from "@/lib/data";
import { ProductCard } from "@/components/product-card";
import { db } from "@/lib/db";
import { websiteSettings } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, categories, rows] = await Promise.all([
    getProducts({ sort: "newest", limit: 4 }),
    getCategories(),
    db ? db.select().from(websiteSettings) : Promise.resolve([]),
  ]);
  const settings = Object.fromEntries(rows.map(row => [row.key, row.value]));
  const homepage = settings.homepage && typeof settings.homepage === "object" ? settings.homepage as Record<string, unknown> : {};
  const settingText = (key: string) => typeof settings[key] === "string" ? settings[key] as string : "";
  const heroTitle = typeof homepage.heroTitle === "string" ? homepage.heroTitle : "";
  const heroSubtitle = typeof homepage.heroSubtitle === "string" ? homepage.heroSubtitle : "";
  const heroImage = typeof homepage.heroImage === "string" ? homepage.heroImage : "";
  const heroDesktop = typeof homepage.heroDesktopImage === "string" ? homepage.heroDesktopImage : "";
  const heroMobile = typeof homepage.heroMobileImage === "string" ? homepage.heroMobileImage : "";
  const cssUrl = (url: string) => url ? `url('${url}')` : "none";
  const heroStyle = { "--hero-desktop": cssUrl(heroDesktop || heroImage), "--hero-mobile": cssUrl(heroMobile || heroImage) } as CSSProperties;
  const brandName = settingText("brandName");
  const phone = settingText("phone");
  const email = settingText("email");
  const address = settingText("address");
  const whatsapp = settingText("whatsapp");
  const facebook = settingText("facebook");
  const instagram = settingText("instagram");
  const organization = {
    "@context": "https://schema.org", "@type": "ClothingStore", name: brandName,
    description: "Contemporary fashion and lifestyle from Dhaka, Bangladesh.",
    ...(phone ? { telephone: phone } : {}), ...(email ? { email } : {}),
    ...(process.env.NEXT_PUBLIC_SITE_URL ? { url: process.env.NEXT_PUBLIC_SITE_URL } : {}),
    ...(address ? { address: { "@type": "PostalAddress", streetAddress: address, addressCountry: "BD" } } : {}),
    sameAs: [facebook, instagram].filter(Boolean),
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }}/>
    <section className="hero"><div className={`hero-image${heroDesktop ? " hero-cropped-desktop" : ""}${heroMobile ? " hero-cropped-mobile" : ""}`} style={heroStyle}/><div className="hero-shade"/><div className="hero-copy"><p className="eyebrow light">{brandName} — DHAKA</p><h1>{heroTitle.split("\n").map((line, index) => <span key={index}>{line}</span>)}</h1><p>{heroSubtitle}</p><Link className="button button-light" href="/shop">Discover the collection <ArrowRight size={16}/></Link></div><div className="hero-caption"><span>01 / A study in stillness</span><span>Dhaka · Bangladesh</span></div><a className="hero-scroll" href="#collection" aria-label="Scroll to collection"><ArrowDown size={17}/></a></section>
    <section className="intro-section section-wrap" id="collection"><div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>Pieces to live <em>in.</em></h2></div><Link className="text-link" href="/shop">Explore all <ArrowUpRight size={16}/></Link></div>
      {products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className="empty-collection"><div className="empty-number">01</div><div><h3>Something considered is on its way.</h3><p>Our collection is being thoughtfully assembled. Return soon to discover the first pieces from YASOÉ.</p></div><Link className="text-link" href="/contact">Stay in touch <ArrowRight size={16}/></Link></div>}
    </section>
    {categories.length > 0 && <section className="category-section"><div className="section-wrap category-inner"><div className="section-heading"><div><p className="eyebrow">FIND YOUR PERSPECTIVE</p><h2>Explore by <em>edit.</em></h2></div></div><div className="category-list">{categories.slice(0, 4).map((category, index) => <Link key={category.id} href={`/shop?category=${category.slug}`} className="category-item"><span className="category-index">0{index + 1}</span><span className="category-item-name">{category.imageUrl && <img src={category.imageUrl} alt=""/>}{category.name}</span><ArrowUpRight size={18}/></Link>)}</div></div></section>}
    <section className="editorial"><div className="editorial-photo" style={heroImage?{backgroundImage:`url('${heroImage}')`}:undefined}/><div className="editorial-copy"><p className="eyebrow">OUR PERSPECTIVE</p><h2>Quiet confidence.<br/><em>Uncomplicated form.</em></h2><p>We believe the things we wear can feel like an extension of who we are: intentional, effortless, entirely our own. YASOÉ brings a considered point of view to everyday dressing.</p><Link className="text-link" href="/about">Discover our story <ArrowRight size={16}/></Link></div></section>
    <section className="contact-band"><p className="eyebrow light">A PERSONAL NOTE, ALWAYS</p><h2>We’d love to hear<br/><em>from you.</em></h2><p>For a personal recommendation or a question about a piece, our team is a message away.</p>{whatsapp && <a className="button button-light" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Speak with us on WhatsApp <ArrowUpRight size={16}/></a>}</section>
    {instagram && <section className="social-line"><div><p className="eyebrow">FOLLOW THE STORY</p><h2>Follow our story.</h2></div><a href={instagram} target="_blank" rel="noreferrer" className="text-link">Visit Instagram <ArrowUpRight size={16}/></a></section>}
  </>;
}
