// Alta / edición de diseños de Mood Case. Cada diseño (mc_design) tiene un
// producto "espejo" en la tabla Product: es lo que el carrito, el checkout y
// los pedidos compartidos entienden. El precio y el stock de ese producto NO
// mandan (el precio sale de fundasConfig y el stock de mc_stock), pero tiene
// que existir para que OrderItem.productId tenga a qué apuntar.

import { prisma } from "@/lib/prisma";
import { fundasConfig } from "@/config/fundas";

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Categoría interna donde viven los productos espejo. No se muestra en la
// tienda principal (ver getCategories) para no mezclar las fundas con el resto.
async function getMirrorCategoryId() {
  const slug = fundasConfig.categorySlug;
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) return existing.id;
  const created = await prisma.category.create({
    data: { name: "Mood Case (interno)", slug, order: 999 },
  });
  return created.id;
}

export type DesignInput = {
  name: string;
  slug: string;
  description: string;
  imagesBrillosa: string[];
  imagesMate: string[];
  active: boolean;
};

export async function createDesign(input: DesignInput) {
  const categoryId = await getMirrorCategoryId();
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description || input.name,
        price: fundasConfig.price,
        images: input.imagesBrillosa,
        isUsed: false,
        quantity: null, // el stock real vive en mc_stock
        categoryId,
      },
    });
    return tx.moodCaseDesign.create({
      data: { ...input, productId: product.id },
    });
  });
}

export async function updateDesign(id: string, input: DesignInput) {
  const design = await prisma.moodCaseDesign.findUniqueOrThrow({ where: { id } });
  return prisma.$transaction(async (tx) => {
    if (design.productId) {
      await tx.product.update({
        where: { id: design.productId },
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description || input.name,
          images: input.imagesBrillosa,
          price: fundasConfig.price,
        },
      });
    }
    return tx.moodCaseDesign.update({ where: { id }, data: input });
  });
}

// Borra solo si nunca se vendió (ni se vendió ni quedan ya hechas): si tiene
// historial hay que ocultarlo (active = false), no borrarlo.
export async function deleteDesign(id: string) {
  const design = await prisma.moodCaseDesign.findUniqueOrThrow({ where: { id } });
  const sold = await prisma.moodCaseOrderLine.count({ where: { designId: id } });
  if (sold > 0) {
    throw new Error("Este diseño ya tiene pedidos: ocultalo en vez de borrarlo.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.moodCaseReadyStock.deleteMany({ where: { designId: id } });
    await tx.moodCaseDesign.delete({ where: { id } });
    if (design.productId) await tx.product.delete({ where: { id: design.productId } });
  });
}
