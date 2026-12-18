import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DeleteButton } from "@/components/admin/delete-button";
import { fundasConfig } from "@/config/fundas";
import { formatPrice } from "@/lib/format";
import { deleteDesignAction, setDesignActive } from "../actions";

export default async function AdminDesignsPage() {
  const designs = await prisma.moodCaseDesign.findMany({
    orderBy: { createdAt: "desc" },
    include: { ready: true, _count: { select: { orderLines: true } } },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Diseños de Mood Case</h1>
          <p className="text-sm text-zinc-500">
            Los diseños no se agotan. Precio único: {formatPrice(fundasConfig.price)}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/fundas" className={buttonVariants({ variant: "outline" })}>
            ← Stock
          </Link>
          <Link href="/admin/fundas/disenos/nuevo" className={buttonVariants()}>
            Nuevo diseño
          </Link>
        </div>
      </div>

      {designs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
          Todavía no hay diseños. Mientras tanto la tienda muestra fundas de ejemplo.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
          {designs.map((design) => {
            const ready = design.ready.reduce((sum, r) => sum + r.quantity, 0);
            return (
              <div key={design.id} className="flex items-center gap-4 p-3">
                {design.imagesBrillosa[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={design.imagesBrillosa[0]} alt="" className="size-14 rounded-lg object-cover" />
                ) : (
                  <div className="size-14 rounded-lg bg-zinc-100" />
                )}
                <div className="flex flex-1 flex-col gap-0.5">
                  <Link href={`/admin/fundas/disenos/${design.id}/editar`} className="font-medium hover:underline">
                    {design.name}
                  </Link>
                  <span className="text-xs text-zinc-400">
                    /fundas/{design.slug} · {design.imagesBrillosa.length} fotos brillosa ·{" "}
                    {design.imagesMate.length} mate
                  </span>
                </div>
                {ready > 0 && <Badge variant="secondary">{ready} ya hechas</Badge>}
                <Badge variant={design.active ? "default" : "outline"}>
                  {design.active ? "Visible" : "Oculto"}
                </Badge>
                <form action={setDesignActive.bind(null, design.id, !design.active)}>
                  <button type="submit" className="text-sm text-zinc-600 hover:underline">
                    {design.active ? "Ocultar" : "Mostrar"}
                  </button>
                </form>
                {design._count.orderLines === 0 && ready === 0 && (
                  <DeleteButton action={deleteDesignAction.bind(null, design.id)} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
