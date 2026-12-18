import type { Metadata } from "next";
import Link from "next/link";
import { FundaCard } from "@/components/fundas/funda-card";
import { fundasConfig } from "@/config/fundas";
import { getFundaModels, getFundasCatalog } from "@/lib/queries/fundas";

// El stock cambia con cada venta y la base no existe en el build: nunca prerenderizar.
export const dynamic = "force-dynamic";

const base = fundasConfig.basePath;

// Título dinámico según el modelo elegido (?modelo=16).
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ modelo?: string }>;
}): Promise<Metadata> {
  const { modelo } = await searchParams;
  const model = (await getFundaModels()).find((m) => m.slug === modelo);
  return {
    title: model ? `Fundas para ${model.label}` : "Todas las fundas",
    description: model
      ? `Fundas para ${model.label} con diseños para todos los moods. Retirá en el local.`
      : fundasConfig.description,
    // Cada modelo es su propia URL indexable; el resto de parámetros no.
    alternates: { canonical: model ? `${base}/catalogo?modelo=${model.slug}` : `${base}/catalogo` },
  };
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<{ modelo?: string }>;
}) {
  const { modelo } = await searchParams;
  const models = await getFundaModels();
  const model = models.find((m) => m.slug === modelo);

  // Todos los diseños sirven para cualquier modelo: el filtro no esconde
  // diseños, deja el modelo preelegido en la ficha y avisa si no hay stock.
  const { fundas, isDemo } = await getFundasCatalog();
  const visibles = fundas;
  const modelSinStock = model && model.mate + model.brillosa === 0;

  return (
    <div className="mood-wrap">
      <h1 className="mood-page-title">
        {model ? `Fundas para ${model.label}` : "Todas las fundas"}
      </h1>

      <nav aria-label="Filtrar por modelo" className="mood-filters">
        <Link href={`${base}/catalogo`} aria-current={!model}>
          Todas
        </Link>
        {models.map((m) => (
          <Link
            key={m.slug}
            href={`${base}/catalogo?modelo=${m.slug}`}
            aria-current={model?.slug === m.slug}
          >
            {m.label}
          </Link>
        ))}
      </nav>

      {model && (
        <p className="mood-notice" style={{ marginBottom: 20 }}>
          {modelSinStock
            ? `Por ahora no hay fundas para ${model.label}. Volvé pronto o elegí otro modelo.`
            : `Quedan ${model.brillosa} brillosas y ${model.mate} mate para ${model.label}. Entrá a un diseño y elegí el tipo.`}
        </p>
      )}

      {visibles.length === 0 ? (
        <p className="mood-empty">
          Todavía no hay fundas para este modelo. Probá con otro o mirá{" "}
          <Link href={`${base}/catalogo`} style={{ borderBottom: "2px solid var(--mood-amarillo)" }}>
            todas las fundas
          </Link>
          .
        </p>
      ) : (
        <div className="mood-grid">
          {visibles.map((funda, i) => (
            <FundaCard key={funda.id} funda={funda} index={i} modelSlug={model?.slug} />
          ))}
        </div>
      )}

      {isDemo && (
        <p className="mood-notice" style={{ marginTop: 20 }}>
          Estas fundas son de ejemplo: se reemplazan por las reales cuando se carguen
          en la categoría «Fundas» del panel de administración.
        </p>
      )}
    </div>
  );
}
