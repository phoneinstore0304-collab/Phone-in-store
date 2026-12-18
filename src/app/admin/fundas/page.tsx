import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { finishLabel } from "@/lib/fundas/types";
import { adjustStockAction, addModel, loadBatch, setModelActive } from "./actions";

const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const reasonLabel: Record<string, string> = {
  PURCHASE: "Compra de lote",
  SALE: "Venta",
  CANCEL_RESTOCK: "Cancelación (vuelve a lisas)",
  ADJUSTMENT: "Ajuste manual",
};

// Panel de stock de las fundas lisas de Mood Case: la cantidad por (tipo,
// modelo) se comparte entre TODOS los diseños. Acá se cargan los lotes que
// compra la dueña ("compré +5 brillosas iPhone 16") y se corrigen errores.
export default async function AdminFundasStockPage() {
  const [models, movements, ready, shortages] = await Promise.all([
    prisma.moodCaseModel.findMany({ orderBy: { order: "asc" }, include: { stocks: true } }),
    prisma.moodCaseStockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { stock: { include: { model: true } } },
    }),
    prisma.moodCaseReadyStock.findMany({
      where: { quantity: { gt: 0 } },
      include: { design: true, model: true },
    }),
    // Pagados sin stock suficiente: hay que resolverlos a mano (o cancelar y reembolsar).
    prisma.moodCaseOrderLine.findMany({
      where: { stockShortage: true, order: { status: "paid" } },
      include: { design: true, model: true, order: true },
    }),
  ]);

  const activeModels = models.filter((m) => m.active);
  const qty = (m: (typeof models)[number], finish: "MATE" | "BRILLOSA") =>
    m.stocks.find((s) => s.finish === finish)?.quantity ?? 0;
  const totalMate = models.reduce((s, m) => s + qty(m, "MATE"), 0);
  const totalBri = models.reduce((s, m) => s + qty(m, "BRILLOSA"), 0);

  // Funciones que devuelven JSX (no componentes): se llaman directo abajo.
  const modelSelect = (id: string) => (
    <select id={id} name="modelId" required className={selectClassName}>
      {activeModels.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
  const finishSelect = (id: string) => (
    <select id={id} name="finish" required className={selectClassName}>
      <option value="BRILLOSA">Brillosa</option>
      <option value="MATE">Mate</option>
    </select>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Stock de fundas (Mood Case)</h1>
          <p className="text-sm text-zinc-500">
            Fundas lisas por tipo y modelo. El stock se comparte entre todos los diseños.
          </p>
        </div>
        <Link href="/admin/fundas/disenos" className={buttonVariants()}>
          Diseños →
        </Link>
      </div>

      {shortages.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="font-semibold text-red-700">
            ⛔ {shortages.length} pedido(s) pagado(s) sin stock suficiente
          </p>
          {shortages.map((line) => (
            <p key={line.id} className="text-sm text-red-700">
              Pedido{" "}
              <Link href={`/admin/pedidos/${line.orderId}`} className="font-semibold underline">
                #{line.order.orderNumber}
              </Link>
              : {line.quantity} × {line.design.name} ({finishLabel[line.finish]} · {line.model.name}).
              Coordiná con el cliente o cancelá y reembolsá desde el pedido.
            </p>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-4 py-2 font-medium">Modelo</th>
              <th className="px-4 py-2 text-right font-medium">Brillosa</th>
              <th className="px-4 py-2 text-right font-medium">Mate</th>
              <th className="px-4 py-2 text-right font-medium">Total</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {models.map((m) => (
              <tr key={m.id} className={m.active ? "" : "text-zinc-400"}>
                <td className="px-4 py-2 font-medium">
                  {m.name}
                  {!m.active && " (oculto)"}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{qty(m, "BRILLOSA")}</td>
                <td className="px-4 py-2 text-right tabular-nums">{qty(m, "MATE")}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums">
                  {qty(m, "BRILLOSA") + qty(m, "MATE")}
                </td>
                <td className="px-4 py-2 text-right">
                  <form action={setModelActive.bind(null, m.id, !m.active)}>
                    <button type="submit" className="text-xs text-zinc-500 hover:underline">
                      {m.active ? "Ocultar" : "Mostrar"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            <tr className="bg-zinc-50 font-semibold">
              <td className="px-4 py-2">Total</td>
              <td className="px-4 py-2 text-right tabular-nums">{totalBri}</td>
              <td className="px-4 py-2 text-right tabular-nums">{totalMate}</td>
              <td className="px-4 py-2 text-right tabular-nums">{totalBri + totalMate}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form action={loadBatch} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="font-semibold text-zinc-900">Compré fundas (cargar lote)</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="b-finish">Tipo</Label>
              {finishSelect("b-finish")}
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="b-model">Modelo</Label>
              {modelSelect("b-model")}
            </div>
            <div className="flex w-24 flex-col gap-1">
              <Label htmlFor="b-qty">Cantidad (+)</Label>
              <Input id="b-qty" name="quantity" type="number" min={1} step={1} required />
            </div>
          </div>
          <Input name="note" placeholder="Nota (opcional): proveedor, factura..." />
          <div>
            <Button type="submit" size="sm">
              Sumar al stock
            </Button>
          </div>
        </form>

        <form action={adjustStockAction} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="font-semibold text-zinc-900">Corregir stock (error o funda fallada)</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="a-finish">Tipo</Label>
              {finishSelect("a-finish")}
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="a-model">Modelo</Label>
              {modelSelect("a-model")}
            </div>
            <div className="flex w-24 flex-col gap-1">
              <Label htmlFor="a-delta">Ajuste (±)</Label>
              <Input id="a-delta" name="delta" type="number" step={1} required placeholder="-1" />
            </div>
          </div>
          <Input name="note" placeholder="Motivo (obligatorio)" required />
          <div>
            <Button type="submit" size="sm" variant="outline">
              Aplicar ajuste
            </Button>
          </div>
        </form>
      </div>

      <form action={addModel} className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex min-w-60 flex-1 flex-col gap-1">
          <Label htmlFor="m-name">Agregar un modelo nuevo de iPhone</Label>
          <Input id="m-name" name="name" placeholder="iPhone 17 Air" required />
        </div>
        <Button type="submit" size="sm" variant="outline">
          Agregar modelo
        </Button>
      </form>

      {ready.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <h2 className="mb-2 font-semibold text-amber-800">Fundas ya hechas (excepciones)</h2>
          <p className="mb-2 text-xs text-amber-700">
            Quedaron con el diseño aplicado por una cancelación. Se venden primero, solo para ese
            diseño.
          </p>
          {ready.map((r) => (
            <p key={r.id} className="text-sm text-amber-900">
              {r.quantity} × {r.design.name} — {finishLabel[r.finish]} · {r.model.name}
            </p>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 font-semibold text-zinc-900">Últimos movimientos</h2>
        <div className="flex flex-col divide-y divide-zinc-100 text-sm">
          {movements.map((mv) => (
            <div key={mv.id} className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-zinc-600">
                {mv.createdAt.toLocaleString("es-AR")} · {reasonLabel[mv.reason] ?? mv.reason} ·{" "}
                {mv.stock.model.name} {finishLabel[mv.stock.finish]}
                {mv.note ? ` — ${mv.note}` : ""}
              </span>
              <span className={`font-semibold tabular-nums ${mv.delta > 0 ? "text-emerald-600" : "text-zinc-800"}`}>
                {mv.delta > 0 ? `+${mv.delta}` : mv.delta}
              </span>
            </div>
          ))}
          {movements.length === 0 && <p className="text-zinc-400">Sin movimientos todavía.</p>}
        </div>
      </div>
    </div>
  );
}
