// Lógica de stock de Mood Case (fundas sublimadas).
//
// Regla central: el DISEÑO es infinito; lo finito es la funda lisa, que se
// identifica por (tipo mate/brillosa, modelo) y su stock lo comparten todos
// los diseños. Más una excepción: las fundas "ya hechas" (un pedido pagado
// que se canceló después de sublimar) cuentan solo para ese diseño.
//
//   disponible(diseño, tipo, modelo) = lisas(tipo, modelo) + ya hechas(diseño, tipo, modelo)
//
// Todo el descuento es ATÓMICO: un UPDATE condicionado a quantity >= n. Si dos
// pagos llegan a la vez por la última funda, uno se lleva 0 filas afectadas y
// recibe InsufficientStockError (nunca queda stock negativo; además hay un
// CHECK en la base). Ver docs/fundas/BACKEND-stock-de-fundas.md.
//
// Flujo (conectado al checkout y al webhook de Mercado Pago):
//   1. checkout → validateAvailability() y createPendingOrderLines() (NO descuenta)
//   2. pago aprobado (webhook) → consumeStockForOrder() descuenta, en la misma transacción
//   3. cancelación de un pedido pagado → releaseStockForOrder()

import { prisma } from "@/lib/prisma";
import type { MoodCaseFinish } from "@/generated/prisma/client";

// Cliente de transacción de Prisma (lo que recibe $transaction(async (tx) => …)).
export type StockTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

// Se lanza cuando no alcanza el stock de una combinación. El que llama decide
// qué hacer (en el webhook: marcar el pedido para revisión y avisar).
export class InsufficientStockError extends Error {
  constructor(
    public readonly designId: string,
    public readonly finish: MoodCaseFinish,
    public readonly modelId: string,
    public readonly requested: number,
  ) {
    super(
      `Sin stock suficiente (diseño ${designId}, ${finish}, modelo ${modelId}, pedidas ${requested})`,
    );
    this.name = "InsufficientStockError";
  }
}

export type StockLine = {
  designId: string;
  finish: MoodCaseFinish;
  modelId: string;
  quantity: number;
  unitPrice: number;
};

// ── Lectura ────────────────────────────────────────────────────────────

export type StockCell = { finish: MoodCaseFinish; modelId: string; quantity: number };

// Grilla modelo × tipo para el panel: modelos activos con sus dos cantidades.
export async function getStockGrid() {
  const models = await prisma.moodCaseModel.findMany({
    where: { active: true },
    orderBy: { order: "asc" },
    include: { stocks: true },
  });
  return models.map((m) => ({
    id: m.id,
    name: m.name,
    slug: m.slug,
    mate: m.stocks.find((s) => s.finish === "MATE")?.quantity ?? 0,
    brillosa: m.stocks.find((s) => s.finish === "BRILLOSA")?.quantity ?? 0,
  }));
}

// Disponible para un diseño: lisas compartidas + ya hechas de ESE diseño.
// Devuelve una fila por (tipo, modelo) activa; `ready` es cuántas de las
// disponibles ya tienen el diseño aplicado (para avisar al vendedor).
export async function getDesignAvailability(designId: string) {
  const [stocks, ready] = await Promise.all([
    prisma.moodCaseStock.findMany({ where: { model: { active: true } } }),
    prisma.moodCaseReadyStock.findMany({ where: { designId } }),
  ]);
  return stocks.map((s) => {
    const r =
      ready.find((x) => x.finish === s.finish && x.modelId === s.modelId)?.quantity ?? 0;
    return {
      finish: s.finish,
      modelId: s.modelId,
      blank: s.quantity,
      ready: r,
      available: s.quantity + r,
    };
  });
}

// ── Checkout: validar y registrar lo pedido ────────────────────────────

// Cuenta lo que hace falta de lisas por (tipo, modelo), restando lo que cada
// línea cubre con fundas ya hechas de SU diseño. Devuelve un mensaje de error
// o null si alcanza. Es una validación previa (amable); el descuento real y
// atómico ocurre en consumeStockForOrder.
export async function validateAvailability(lines: StockLine[]): Promise<string | null> {
  const needBlank = new Map<string, number>();
  for (const l of lines) {
    const ready = await prisma.moodCaseReadyStock.findUnique({
      where: { designId_finish_modelId: { designId: l.designId, finish: l.finish, modelId: l.modelId } },
    });
    const fromBlank = Math.max(0, l.quantity - (ready?.quantity ?? 0));
    const key = `${l.finish}:${l.modelId}`;
    needBlank.set(key, (needBlank.get(key) ?? 0) + fromBlank);
  }
  for (const [key, need] of needBlank) {
    if (need === 0) continue;
    const [finish, modelId] = key.split(":") as [MoodCaseFinish, string];
    const stock = await prisma.moodCaseStock.findUnique({
      where: { finish_modelId: { finish, modelId } },
      include: { model: true },
    });
    if (!stock || !stock.model.active || stock.quantity < need) {
      const label = stock ? `${stock.model.name} ${finish === "MATE" ? "mate" : "brillosa"}` : "esa funda";
      return `No hay stock suficiente de ${label}${stock ? ` (quedan ${stock.quantity})` : ""}.`;
    }
  }
  return null;
}

// Registra qué (diseño, tipo, modelo) pidió el pedido. NO descuenta stock:
// eso pasa recién al aprobarse el pago. Usar dentro de la transacción que crea el pedido.
export async function createPendingOrderLines(tx: StockTx, orderId: string, lines: StockLine[]) {
  for (const l of lines) {
    await tx.moodCaseOrderLine.create({
      data: {
        orderId,
        designId: l.designId,
        finish: l.finish,
        modelId: l.modelId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      },
    });
  }
}

// ── Descuento (al aprobarse el pago) ───────────────────────────────────

export type ConsumeResult = {
  lineId: string;
  designId: string;
  finish: MoodCaseFinish;
  modelId: string;
  fromReady: number;
  fromBlank: number;
  shortage: boolean;
};

// Descuenta el stock de las líneas pendientes del pedido (las creadas por
// createPendingOrderLines). Usar DENTRO de una transacción. Primero se consumen
// las fundas ya hechas de ese diseño y después las lisas; `fromReady` sirve
// para avisar al vendedor ("usar la ya hecha").
//
// onShortage:
//   "throw" (default): lanza InsufficientStockError si una línea no alcanza.
//   "flag": no lanza; deja la línea marcada stockShortage = true para resolverla
//           a mano. Es lo que usa el webhook: el cliente YA pagó, así que no se
//           puede deshacer el pedido; hay que avisar y resolver.
export async function consumeStockForOrder(
  tx: StockTx,
  orderId: string,
  opts: { onShortage?: "throw" | "flag" } = {},
): Promise<ConsumeResult[]> {
  const mode = opts.onShortage ?? "throw";
  const pending = await tx.moodCaseOrderLine.findMany({
    where: { orderId, consumedAt: null },
    orderBy: { createdAt: "asc" },
  });
  const results: ConsumeResult[] = [];

  for (const line of pending) {
    const { designId, finish, modelId, quantity } = line;

    // Reclamar la línea primero evita descontar dos veces si el webhook se repite.
    const claimed = await tx.moodCaseOrderLine.updateMany({
      where: { id: line.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (claimed.count !== 1) continue;

    // 1) Ya hechas de este diseño (toma lo que haya, hasta `quantity`).
    const readyRow = await tx.moodCaseReadyStock.findUnique({
      where: { designId_finish_modelId: { designId, finish, modelId } },
    });
    let fromReady = 0;
    if (readyRow && readyRow.quantity > 0) {
      const take = Math.min(readyRow.quantity, quantity);
      // Condicionado a quantity >= take: si otro pago se la llevó, 0 filas.
      const r = await tx.moodCaseReadyStock.updateMany({
        where: { id: readyRow.id, quantity: { gte: take } },
        data: { quantity: { decrement: take } },
      });
      if (r.count === 1) fromReady = take;
    }

    // 2) El resto sale de las lisas compartidas (tipo, modelo).
    const fromBlank = quantity - fromReady;
    let ok = true;
    if (fromBlank > 0) {
      const stock = await tx.moodCaseStock.findUnique({
        where: { finish_modelId: { finish, modelId } },
      });
      const r = stock
        ? await tx.moodCaseStock.updateMany({
            where: { id: stock.id, quantity: { gte: fromBlank } },
            data: { quantity: { decrement: fromBlank } },
          })
        : { count: 0 };
      if (r.count === 1 && stock) {
        await tx.moodCaseStockMovement.create({
          data: { stockId: stock.id, delta: -fromBlank, reason: "SALE", orderId },
        });
      } else {
        ok = false;
      }
    }

    if (!ok) {
      if (mode === "throw") throw new InsufficientStockError(designId, finish, modelId, quantity);
      // Se devuelve lo que se hubiera tomado de "ya hechas" y se marca la línea.
      if (fromReady > 0) {
        await tx.moodCaseReadyStock.update({
          where: { designId_finish_modelId: { designId, finish, modelId } },
          data: { quantity: { increment: fromReady } },
        });
      }
      await tx.moodCaseOrderLine.update({
        where: { id: line.id },
        data: { stockShortage: true, fromReady: 0, fromBlank: 0 },
      });
      results.push({ lineId: line.id, designId, finish, modelId, fromReady: 0, fromBlank: 0, shortage: true });
      continue;
    }

    await tx.moodCaseOrderLine.update({ where: { id: line.id }, data: { fromReady, fromBlank } });
    results.push({ lineId: line.id, designId, finish, modelId, fromReady, fromBlank, shortage: false });
  }
  return results;
}

// ── Cancelación de un pedido ya pagado ─────────────────────────────────

// "LISAS": la funda todavía no se sublimó → vuelve al stock compartido.
// "EXCEPCION": ya se sublimó → queda como funda ya hecha de ese diseño.
export type ReleaseMode = "LISAS" | "EXCEPCION";

// Devuelve el stock de un pedido cancelado. `modes` indica, por id de línea
// (mc_order_line.id), qué hacer con las unidades que habían salido de LISAS
// (default "LISAS"). Las que habían salido de "ya hechas" vuelven siempre a
// "ya hechas". Es idempotente: una línea ya liberada no se toca de nuevo.
export async function releaseStockForOrder(
  tx: StockTx,
  orderId: string,
  modes: Record<string, ReleaseMode> = {},
  createdBy?: string,
) {
  const lines = await tx.moodCaseOrderLine.findMany({
    where: { orderId, releasedAt: null, consumedAt: { not: null }, stockShortage: false },
  });

  for (const line of lines) {
    // Marcar primero (condicionado) garantiza que dos cancelaciones simultáneas no dupliquen.
    const claimed = await tx.moodCaseOrderLine.updateMany({
      where: { id: line.id, releasedAt: null },
      data: { releasedAt: new Date() },
    });
    if (claimed.count !== 1) continue;

    const toReady =
      line.fromReady + (modes[line.id] === "EXCEPCION" ? line.fromBlank : 0);
    const toBlank = line.quantity - toReady;

    if (toReady > 0) {
      await tx.moodCaseReadyStock.upsert({
        where: {
          designId_finish_modelId: {
            designId: line.designId,
            finish: line.finish,
            modelId: line.modelId,
          },
        },
        create: {
          designId: line.designId,
          finish: line.finish,
          modelId: line.modelId,
          quantity: toReady,
        },
        update: { quantity: { increment: toReady } },
      });
    }
    if (toBlank > 0) {
      const stock = await tx.moodCaseStock.upsert({
        where: { finish_modelId: { finish: line.finish, modelId: line.modelId } },
        create: { finish: line.finish, modelId: line.modelId, quantity: toBlank },
        update: { quantity: { increment: toBlank } },
      });
      await tx.moodCaseStockMovement.create({
        data: { stockId: stock.id, delta: toBlank, reason: "CANCEL_RESTOCK", orderId, createdBy },
      });
    }
  }
}

// ── Carga de lotes y ajustes (panel de la dueña) ───────────────────────

// "Compré +5 brillosas iPhone 16": suma al stock compartido y deja historial.
export async function addStockBatch(input: {
  finish: MoodCaseFinish;
  modelId: string;
  quantity: number; // > 0
  note?: string;
  createdBy?: string;
}) {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new Error("La cantidad del lote debe ser un entero mayor a 0");
  }
  return prisma.$transaction(async (tx) => {
    const stock = await tx.moodCaseStock.upsert({
      where: { finish_modelId: { finish: input.finish, modelId: input.modelId } },
      create: { finish: input.finish, modelId: input.modelId, quantity: input.quantity },
      update: { quantity: { increment: input.quantity } },
    });
    await tx.moodCaseStockMovement.create({
      data: {
        stockId: stock.id,
        delta: input.quantity,
        reason: "PURCHASE",
        note: input.note,
        createdBy: input.createdBy,
      },
    });
    return stock;
  });
}

// Corrección manual (error de carga, funda fallada): delta positivo o negativo.
// Exige una nota y nunca deja el stock en negativo.
export async function adjustStock(input: {
  finish: MoodCaseFinish;
  modelId: string;
  delta: number; // ≠ 0
  note: string;
  createdBy?: string;
}) {
  if (!Number.isInteger(input.delta) || input.delta === 0) {
    throw new Error("El ajuste debe ser un entero distinto de 0");
  }
  if (!input.note.trim()) throw new Error("El ajuste necesita una nota con el motivo");

  return prisma.$transaction(async (tx) => {
    const stock = await tx.moodCaseStock.findUnique({
      where: { finish_modelId: { finish: input.finish, modelId: input.modelId } },
    });
    if (!stock) throw new Error("No existe stock para esa combinación");
    const r = await tx.moodCaseStock.updateMany({
      where: {
        id: stock.id,
        ...(input.delta < 0 ? { quantity: { gte: -input.delta } } : {}),
      },
      data: { quantity: { increment: input.delta } },
    });
    if (r.count !== 1) throw new Error("El ajuste dejaría el stock en negativo");
    await tx.moodCaseStockMovement.create({
      data: {
        stockId: stock.id,
        delta: input.delta,
        reason: "ADJUSTMENT",
        note: input.note,
        createdBy: input.createdBy,
      },
    });
  });
}
