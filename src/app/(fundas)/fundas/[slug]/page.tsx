import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FundaCard } from "@/components/fundas/funda-card";
import { FundaPdp } from "@/components/fundas/funda-pdp";
import { fundasConfig } from "@/config/fundas";
import { getFundaBySlug, getFundaModels, getFundasCatalog } from "@/lib/queries/fundas";
import { getSiteUrl } from "@/lib/site-url";

// El stock cambia con cada venta y la base no existe en el build: nunca prerenderizar.
export const dynamic = "force-dynamic";

const base = fundasConfig.basePath;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const funda = await getFundaBySlug(slug);
  if (!funda) return { title: "Funda no encontrada" };

  const description = funda.isDemo
    ? fundasConfig.description
    : funda.description.slice(0, 160);
  return {
    title: funda.name,
    description,
    alternates: { canonical: `${base}/${funda.slug}` },
    openGraph: { title: funda.name, description, images: funda.images.slice(0, 1) },
    // Las fundas de ejemplo no se indexan.
    robots: funda.isDemo ? { index: false } : undefined,
  };
}

export default async function FundaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ modelo?: string }>;
}) {
  const { slug } = await params;
  const { modelo } = await searchParams;
  const funda = await getFundaBySlug(slug);
  if (!funda) notFound();
  const models = await getFundaModels();

  // "También te pueden gustar": otras fundas del catálogo.
  const { fundas } = await getFundasCatalog();
  const related = fundas.filter((f) => f.id !== funda.id).slice(0, 4);


  // Datos estructurados schema.org/Product (solo productos reales).
  const jsonLd = funda.isDemo
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Product",
        name: funda.name,
        description: funda.description,
        image: funda.images,
        brand: { "@type": "Brand", name: fundasConfig.brand },
        offers: {
          "@type": "Offer",
          url: `${getSiteUrl()}${base}/${funda.slug}`,
          priceCurrency: "ARS",
          price: funda.price,
          availability:
            funda.available <= 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
        },
      };

  return (
    <div className="mood-wrap">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}

      <nav aria-label="Ruta" className="mood-crumbs">
        <Link href={base}>Mood Case</Link>
        <span aria-hidden>/</span>
        <Link href={`${base}/catalogo`}>Fundas</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{funda.name}</span>
      </nav>

      <FundaPdp funda={funda} models={models} initialModelSlug={modelo} />

      {related.length > 0 && (
        <section aria-labelledby="relacionadas">
          <div className="mood-sechead">
            <h2 id="relacionadas">También te pueden gustar</h2>
            <Link href={`${base}/catalogo`}>Ver todas</Link>
          </div>
          <div className="mood-grid">
            {related.map((f, i) => (
              <FundaCard key={f.id} funda={f} index={i + 1} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
