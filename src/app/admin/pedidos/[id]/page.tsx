import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteButton } from "@/components/admin/delete-button";
import { formatPrice } from "@/lib/format";
import type { ShippingInfo } from "@/lib/validations/checkout";
import { finishLabel } from "@/lib/fundas/types";
import { buildDisplayItems } from "@/lib/fundas/orders";
import { cancelMoodOrder } from "@/app/admin/fundas/actions";
import { updateFulfillmentStatus, deleteOrder } from "../actions";

const statusLabel: Record<string, { label: string; variant: "secondary" | "default" | "outline" }> = {
  pending: { label: "Pendiente", variant: "secondary" },
  paid: { label: "Pagado", variant: "default" },
  cancelled: { label: "Cancelado", variant: "outline" },
};

const fulfillmentLabel: Record<string, string> = {
  pending: "Pagado (sin gestionar)",
  shipped: "Enviado",
  delivered: "Entregado",
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-zinc-400">{label}</span>
      <span className="text-sm text-zinc-800">{value}</span>
    </div>
  );
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: true,
      items: { include: { product: { include: { moodCaseDesign: true } } } },
      moodCaseLines: { include: { design: true, model: true } },
    },
  });
  if (!order) notFound();

  const status = statusLabel[order.status] ?? statusLabel.pending;
  // El checkout solo manda method: "pickup" por ahora (ver
  // shippingInfoSchema) — se castea en vez de validar con Zod de nuevo
  // porque esto ya se guardó validado en el momento de la compra.
  const shipping = order.shippingInfo as ShippingInfo | null;
  // Las fundas se muestran con tipo y modelo (ver lib/fundas/orders.ts).
  const displayItems = buildDisplayItems(order.items, order.moodCaseLines);
  const canCancelMood =
    order.status === "paid" && order.fulfillmentStatus === "pending" && order.moodCaseLines.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-zinc-900">
          Pedido #{order.orderNumber} — {order.user.name ?? order.user.email}
        </h1>
        <div className="flex items-center gap-3">
          <Badge variant={status.variant}>{status.label}</Badge>
          <DeleteButton action={deleteOrder.bind(null, order.id)} />
        </div>
      </div>

      <div className="flex flex-col gap-6 rounded-xl border border-zinc-200 bg-white p-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Field label="Fecha" value={order.createdAt.toLocaleString("es-AR")} />
          <Field label="Email" value={order.user.email} />
          <Field label="Teléfono" value={shipping?.phone ?? "-"} />
          <Field label="Nombre (checkout)" value={shipping?.fullName ?? "-"} />
          <Field label="ID de pago (MP)" value={order.mpPaymentId ?? "-"} />
          {shipping?.notes && <Field label="Nota del cliente" value={shipping.notes} />}
        </div>

        <div className="flex flex-col gap-3 border-t border-zinc-100 pt-5">
          {displayItems.map((item, index) => (
            <div key={index} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-zinc-600">
                {item.name}
                {item.quantity > 1 ? ` × ${item.quantity}` : ""}
              </span>
              <span className="shrink-0 font-medium text-zinc-900">
                {formatPrice(item.price * item.quantity)}
              </span>
            </div>
          ))}
          {order.moodCaseLines.some((l) => l.fromReady > 0) && (
            <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-800">
              ♻ Hay fundas YA HECHAS de este diseño: usalas en vez de sublimar una nueva.
            </p>
          )}
          {order.moodCaseLines.some((l) => l.stockShortage) && (
            <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-700">
              ⛔ Este pedido se pagó pero no había stock de alguna funda. Coordiná con el cliente o
              cancelalo y reembolsalo.
            </p>
          )}
          <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-base font-bold">
            <span>Total</span>
            <span>{formatPrice(order.total.toString())}</span>
          </div>
        </div>
      </div>

      {canCancelMood && (
        <form
          action={cancelMoodOrder.bind(null, order.id)}
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5"
        >
          <h2 className="font-semibold text-zinc-900">Cancelar pedido de fundas</h2>
          <p className="text-xs text-zinc-500">
            Solo se puede mientras no se haya enviado/entregado. Elegí qué pasa con cada funda; el
            reembolso hay que hacerlo a mano desde Mercado Pago.
          </p>
          {order.moodCaseLines.filter((l) => !l.stockShortage).map((line) => (
            <label key={line.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {line.quantity} × {line.design.name} ({finishLabel[line.finish]} · {line.model.name})
              </span>
              <select
                name={`mode-${line.id}`}
                defaultValue="LISAS"
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                <option value="LISAS">Todavía no se sublimó → vuelve a lisas</option>
                <option value="EXCEPCION">Ya se sublimó → queda como funda ya hecha</option>
              </select>
            </label>
          ))}
          <div>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className="text-red-600"
            >
              Cancelar pedido y devolver stock
            </Button>
          </div>
        </form>
      )}

      {order.status === "paid" && (
        <form
          action={async (formData) => {
            "use server";
            await updateFulfillmentStatus(order.id, String(formData.get("fulfillmentStatus")));
          }}
          className="flex items-center gap-3"
        >
          <select
            name="fulfillmentStatus"
            defaultValue={order.fulfillmentStatus}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {Object.entries(fulfillmentLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm">
            Actualizar estado
          </Button>
        </form>
      )}
    </div>
  );
}
