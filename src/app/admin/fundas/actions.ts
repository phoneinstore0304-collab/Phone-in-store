"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit-log";
import { addStockBatch, adjustStock, releaseStockForOrder, type ReleaseMode } from "@/lib/fundas/stock";
import { createDesign, deleteDesign, slugify, updateDesign, type DesignInput } from "@/lib/fundas/designs";

const finishSchema = z.enum(["MATE", "BRILLOSA"]);

function refresh() {
  revalidatePath("/admin/fundas");
  revalidatePath("/fundas", "layout");
}

// ── Stock ──────────────────────────────────────────────────────────────

// "Compré +5 brillosas iPhone 16": suma al stock compartido de todos los diseños.
export async function loadBatch(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      finish: finishSchema,
      modelId: z.string().min(1),
      quantity: z.coerce.number().int().min(1, "La cantidad tiene que ser 1 o más"),
      note: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");

  const stock = await addStockBatch({ ...parsed.data, createdBy: admin.email });
  await logAdminAction(admin.id, "UPDATE", "MoodCaseStock", stock.id);
  refresh();
}

// Corrección manual (error de carga, funda fallada): suma o resta, con motivo.
export async function adjustStockAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      finish: finishSchema,
      modelId: z.string().min(1),
      delta: z.coerce.number().int().refine((n) => n !== 0, "El ajuste no puede ser 0"),
      note: z.string().trim().min(1, "Escribí el motivo del ajuste"),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");

  await adjustStock({ ...parsed.data, createdBy: admin.email });
  await logAdminAction(admin.id, "UPDATE", "MoodCaseStock", `${parsed.data.finish}:${parsed.data.modelId}`);
  refresh();
}

// ── Modelos de iPhone ──────────────────────────────────────────────────

export async function addModel(formData: FormData) {
  const admin = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Escribí el nombre del modelo (ej: iPhone 17 Air)");
  const slug = slugify(name.replace(/^iphone\s*/i, ""));
  if (!slug) throw new Error("Nombre inválido");

  const last = await prisma.moodCaseModel.aggregate({ _max: { order: true } });
  const model = await prisma.moodCaseModel.create({
    data: { name, slug, order: (last._max.order ?? 0) + 1 },
  });
  // Arranca con las dos combinaciones en 0, para que aparezca en la grilla.
  await prisma.moodCaseStock.createMany({
    data: [
      { finish: "MATE", modelId: model.id, quantity: 0 },
      { finish: "BRILLOSA", modelId: model.id, quantity: 0 },
    ],
  });
  await logAdminAction(admin.id, "CREATE", "MoodCaseModel", model.id);
  refresh();
}

export async function setModelActive(modelId: string, active: boolean) {
  const admin = await requireAdmin();
  await prisma.moodCaseModel.update({ where: { id: modelId }, data: { active } });
  await logAdminAction(admin.id, "UPDATE", "MoodCaseModel", modelId);
  refresh();
}

// ── Diseños ────────────────────────────────────────────────────────────

export type DesignFormState = { error?: string };

const designSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  slug: z.string().trim().optional(),
  description: z.string().trim().optional(),
});

function readDesign(formData: FormData): { error: string } | { input: DesignInput } {
  const parsed = designSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const urls = (field: string) => formData.getAll(field).map(String).filter(Boolean);
  const imagesBrillosa = [...urls("keepBrillosa"), ...urls("newBrillosa")];
  if (imagesBrillosa.length === 0) {
    return { error: "Subí al menos una foto de la funda brillosa." };
  }
  return {
    input: {
      name: parsed.data.name,
      slug: slugify(parsed.data.slug || parsed.data.name),
      description: parsed.data.description ?? "",
      imagesBrillosa,
      imagesMate: [...urls("keepMate"), ...urls("newMate")],
      active: formData.get("active") === "on",
    },
  };
}

async function slugTaken(slug: string, exceptDesignId?: string) {
  const [design, product] = await Promise.all([
    prisma.moodCaseDesign.findUnique({ where: { slug } }),
    prisma.product.findUnique({ where: { slug }, include: { moodCaseDesign: true } }),
  ]);
  const takenByDesign = design && design.id !== exceptDesignId;
  const takenByProduct = product && product.moodCaseDesign?.id !== exceptDesignId;
  return Boolean(takenByDesign || takenByProduct);
}

export async function createDesignAction(
  _prev: DesignFormState,
  formData: FormData,
): Promise<DesignFormState> {
  const admin = await requireAdmin();
  const read = readDesign(formData);
  if ("error" in read) return { error: read.error };
  if (await slugTaken(read.input.slug)) return { error: "Ya existe algo con esa dirección (slug). Cambiala." };

  const design = await createDesign(read.input);
  await logAdminAction(admin.id, "CREATE", "MoodCaseDesign", design.id);
  refresh();
  redirect("/admin/fundas/disenos");
}

export async function updateDesignAction(
  id: string,
  _prev: DesignFormState,
  formData: FormData,
): Promise<DesignFormState> {
  const admin = await requireAdmin();
  const read = readDesign(formData);
  if ("error" in read) return { error: read.error };
  if (await slugTaken(read.input.slug, id)) return { error: "Ya existe algo con esa dirección (slug). Cambiala." };

  await updateDesign(id, read.input);
  await logAdminAction(admin.id, "UPDATE", "MoodCaseDesign", id);
  refresh();
  redirect("/admin/fundas/disenos");
}

// Ocultar / mostrar un diseño sin borrarlo.
export async function setDesignActive(id: string, active: boolean) {
  const admin = await requireAdmin();
  await prisma.moodCaseDesign.update({ where: { id }, data: { active } });
  await logAdminAction(admin.id, "UPDATE", "MoodCaseDesign", id);
  refresh();
}

export async function deleteDesignAction(id: string) {
  const admin = await requireAdmin();
  await deleteDesign(id);
  await logAdminAction(admin.id, "DELETE", "MoodCaseDesign", id);
  refresh();
}

// ── Cancelar un pedido de fundas ya pagado ─────────────────────────────

// Solo si todavía no se despachó (fulfillmentStatus "pending"). Por cada funda
// el admin elige: "LISAS" (todavía no se sublimó → vuelve al stock compartido)
// o "EXCEPCION" (ya se sublimó → queda como funda ya hecha de ese diseño).
// El reembolso se hace a mano desde Mercado Pago (no hay API de reembolso acá).
export async function cancelMoodOrder(orderId: string, formData: FormData) {
  const admin = await requireAdmin();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { moodCaseLines: true },
  });
  if (!order || order.status !== "paid") throw new Error("Solo se puede cancelar un pedido pagado.");
  if (order.fulfillmentStatus !== "pending") {
    throw new Error("El pedido ya fue enviado/entregado: no se puede cancelar desde acá.");
  }

  const modes: Record<string, ReleaseMode> = {};
  for (const line of order.moodCaseLines) {
    modes[line.id] = formData.get(`mode-${line.id}`) === "EXCEPCION" ? "EXCEPCION" : "LISAS";
  }

  await prisma.$transaction(async (tx) => {
    await releaseStockForOrder(tx, orderId, modes, admin.email);
    await tx.order.update({ where: { id: orderId }, data: { status: "cancelled" } });
  });

  await logAdminAction(admin.id, "UPDATE", "Order", orderId);
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${orderId}`);
  refresh();
}
