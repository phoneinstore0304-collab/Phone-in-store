import type { Metadata } from "next";
import Link from "next/link";
import { ProbadorTienda } from "@/components/fundas/probador-tienda";
import type { ProbadorDiseno, ProbadorParams } from "@/components/fundas/probador";
import { fundasConfig } from "@/config/fundas";
import { estampas, urlEstampa } from "@/lib/fundas/probador/estampas";
import { getFundaModels, getFundasCatalog } from "@/lib/queries/fundas";

// El stock cambia con cada venta y la base no existe en el build: nunca prerenderizar.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Probador 3D",
  description: "Probá cada diseño de Mood Case en tu iPhone, en 3D.",
};

const mockup = (slug: string, finish: string) =>
  `/fundas/disenos/${slug}-${finish}-frente.webp`;

export default async function ProbadorPage({
  searchParams,
}: {
  searchParams: Promise<ProbadorParams>;
}) {
  const [inicial, modelos, { fundas, isDemo }] = await Promise.all([
    searchParams,
    getFundaModels(),
    getFundasCatalog(),
  ]);

  // Solo se pueden probar los diseños que tienen estampa. Si todavía no hay
  // diseños cargados en la base, se muestran igual (sin poder comprarlos).
  const disenos: ProbadorDiseno[] = estampas.flatMap(({ slug, name }) => {
    const funda = isDemo ? undefined : fundas.find((f) => f.slug === slug);
    if (!isDemo && !funda) return [];
    return [
      {
        id: funda?.id ?? `demo-${slug}`,
        slug,
        name: funda?.name ?? name,
        price: funda?.price ?? fundasConfig.price,
        estampa: urlEstampa(slug),
        imagen: {
          BRILLOSA: funda?.images[0] ?? mockup(slug, "brillosa"),
          MATE: funda?.imagesMate[0] ?? funda?.images[0] ?? mockup(slug, "mate"),
        },
        options: funda?.options ?? [],
        isDemo,
      },
    ];
  });

  return (
    <div className="mood-wrap" style={{ paddingTop: 20, paddingBottom: 56 }}>
      <nav aria-label="Ruta" className="mood-crumbs">
        <Link href={fundasConfig.basePath}>Mood Case</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">Probador 3D</span>
      </nav>
      <h1 className="mood-prob-titulo">Probá tu funda en 3D</h1>
      <ProbadorTienda
        disenos={disenos}
        modelos={modelos.map(({ id, slug, label }) => ({ id, slug, label }))}
        inicial={inicial}
      />
    </div>
  );
}
