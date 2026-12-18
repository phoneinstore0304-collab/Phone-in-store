import { prisma } from "@/lib/prisma";
import { fundasConfig } from "@/config/fundas";
import { demoFundas } from "@/lib/fundas/demo";
import type { Finish, Funda, FundaModel, FundaOption } from "@/lib/fundas/types";

// Modelos de iPhone activos con el stock de fundas lisas (mate / brillosa).
export async function getFundaModels(): Promise<FundaModel[]> {
  const models = await prisma.moodCaseModel.findMany({
    where: { active: true },
    orderBy: { order: "asc" },
    include: { stocks: true },
  });
  return models.map((m) => ({
    id: m.id,
    slug: m.slug,
    label: m.name,
    mate: m.stocks.find((s) => s.finish === "MATE")?.quantity ?? 0,
    brillosa: m.stocks.find((s) => s.finish === "BRILLOSA")?.quantity ?? 0,
  }));
}

type DesignRow = Awaited<ReturnType<typeof loadDesigns>>["designs"][number];

// Una sola vez por request: diseños visibles + todo el stock (lisas y ya hechas).
async function loadDesigns() {
  const [designs, stocks, ready] = await Promise.all([
    prisma.moodCaseDesign.findMany({
      where: { active: true, productId: { not: null } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.moodCaseStock.findMany({ where: { model: { active: true } } }),
    prisma.moodCaseReadyStock.findMany({ where: { quantity: { gt: 0 } } }),
  ]);
  return { designs, stocks, ready };
}

function toFunda(
  design: DesignRow,
  stocks: { finish: Finish; modelId: string; quantity: number }[],
  ready: { designId: string; finish: Finish; modelId: string; quantity: number }[],
  price: number,
): Funda {
  const options: FundaOption[] = stocks.map((s) => {
    const r =
      ready.find(
        (x) => x.designId === design.id && x.finish === s.finish && x.modelId === s.modelId,
      )?.quantity ?? 0;
    return { finish: s.finish, modelId: s.modelId, available: s.quantity + r, ready: r };
  });
  return {
    id: design.productId!,
    slug: design.slug,
    name: design.name,
    description: design.description,
    price,
    images: design.imagesBrillosa,
    imagesMate: design.imagesMate,
    options,
    available: options.reduce((sum, o) => sum + o.available, 0),
    // Los mockups son WebP/PNG con fondo transparente; las fotos reales, JPG.
    isMockup: /\.(webp|png|svg)$/i.test(design.imagesBrillosa[0] ?? ""),
    isDemo: false,
  };
}

// Catálogo: los diseños activos del panel (primero los que tienen algo para
// comprar) o, si todavía no se cargó ninguno, las fundas de ejemplo.
export async function getFundasCatalog(): Promise<{ fundas: Funda[]; isDemo: boolean }> {
  const { designs, stocks, ready } = await loadDesigns();
  if (designs.length === 0) return { fundas: demoFundas, isDemo: true };

  const fundas = designs.map((d) => toFunda(d, stocks, ready, fundasConfig.price));
  return {
    fundas: [...fundas.filter((f) => f.available > 0), ...fundas.filter((f) => f.available === 0)],
    isDemo: false,
  };
}

// Un diseño por slug (o la funda de ejemplo con ese slug).
export async function getFundaBySlug(slug: string): Promise<Funda | null> {
  const design = await prisma.moodCaseDesign.findFirst({
    where: { slug, active: true, productId: { not: null } },
  });
  if (design) {
    const [stocks, ready] = await Promise.all([
      prisma.moodCaseStock.findMany({ where: { model: { active: true } } }),
      prisma.moodCaseReadyStock.findMany({ where: { designId: design.id, quantity: { gt: 0 } } }),
    ]);
    return toFunda(design, stocks, ready, fundasConfig.price);
  }
  return demoFundas.find((f) => f.slug === slug) ?? null;
}
