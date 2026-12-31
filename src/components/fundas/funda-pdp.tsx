"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { FundaGallery } from "@/components/fundas/funda-gallery";
import { formatPrice } from "@/lib/format";
import { fundasConfig } from "@/config/fundas";
import { useCartStore } from "@/lib/store/cart-store";
import { estampas } from "@/lib/fundas/probador/estampas";
import { finishLabel, type Finish, type Funda, type FundaModel } from "@/lib/fundas/types";

// Ficha de la funda: galería + selector de TIPO (mate / brillosa) y MODELO.
// El stock es el de la combinación elegida (compartido entre todos los
// diseños). Al elegir mate se muestran las fotos del acabado mate.
// Agrega al MISMO carrito que el resto del sitio, con la variante elegida.
export function FundaPdp({
  funda,
  models,
  initialModelSlug,
}: {
  funda: Funda;
  models: FundaModel[];
  initialModelSlug?: string;
}) {
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);
  const [justAdded, setJustAdded] = useState(false);

  const availableOf = (finish: Finish, modelId: string) =>
    funda.options.find((o) => o.finish === finish && o.modelId === modelId)?.available ?? 0;

  // Modelo inicial: el de la URL si existe; si no, el primero con algo en stock.
  const fromUrl = models.find((m) => m.slug === initialModelSlug);
  const firstWithStock = models.find(
    (m) => availableOf("BRILLOSA", m.id) > 0 || availableOf("MATE", m.id) > 0,
  );
  const [modelId, setModelId] = useState((fromUrl ?? firstWithStock ?? models[0])?.id ?? "");
  const [finish, setFinish] = useState<Finish>(() =>
    availableOf("BRILLOSA", (fromUrl ?? firstWithStock ?? models[0])?.id ?? "") > 0
      ? "BRILLOSA"
      : "MATE",
  );

  const model = models.find((m) => m.id === modelId);
  const available = availableOf(finish, modelId);
  const gallery =
    finish === "MATE" && funda.imagesMate.length > 0 ? funda.imagesMate : funda.images;
  const disabled = funda.isDemo || !model || available <= 0;

  let label = "Agregar al carrito";
  if (funda.isDemo) label = "Próximamente";
  else if (available <= 0) label = "Sin stock";
  else if (justAdded) label = "¡Agregada!";

  function handleAdd() {
    if (!model) return;
    addItem({
      productId: funda.id,
      slug: funda.slug,
      name: funda.name,
      price: funda.price,
      image: gallery[0],
      // Tope = stock de ESA combinación; el servidor valida el total real.
      maxQuantity: available,
      variant: { finish, modelId: model.id, label: `${finishLabel[finish]} · ${model.label}` },
    });
    openCart();
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  }

  let stockText = "Funda de ejemplo";
  let stockLevel: "ok" | "low" | "out" = "low";
  if (!funda.isDemo) {
    if (available <= 0) {
      stockText = "Sin stock en esta combinación";
      stockLevel = "out";
    } else if (available <= 3) {
      stockText = `Quedan ${available}`;
      stockLevel = "low";
    } else {
      stockText = `Quedan ${available}`;
      stockLevel = "ok";
    }
  }

  return (
    <div className="mood-pdp">
      {/* key: al cambiar de acabado la galería vuelve a la primera foto */}
      <FundaGallery
        key={finish}
        images={gallery}
        alt={funda.name}
        contain={funda.isDemo || funda.isMockup}
        interactive={!funda.isDemo}
      />

      <div className="mood-pdp-info">
        <h1>{funda.name}</h1>

        <p className="mood-pdp-price">
          {formatPrice(funda.price)}
          <small>3 cuotas de {formatPrice(funda.price / 3)} sin interés</small>
        </p>

        <div role="group" aria-label="Tipo de funda">
          <p className="mood-opt-title">Tipo</p>
          <div className="mood-opts">
            {(["BRILLOSA", "MATE"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className="mood-opt"
                aria-pressed={finish === f}
                onClick={() => setFinish(f)}
              >
                {finishLabel[f]}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Modelo de iPhone">
          <p className="mood-opt-title">Modelo</p>
          <div className="mood-opts">
            {models.map((m) => {
              const stock = availableOf(finish, m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className="mood-opt"
                  aria-pressed={modelId === m.id}
                  data-out={!funda.isDemo && stock <= 0}
                  onClick={() => setModelId(m.id)}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <span className={`mood-stock mood-stock--${stockLevel}`} aria-live="polite">
          {stockText}
        </span>

        <p style={{ margin: 0, whiteSpace: "pre-line", lineHeight: 1.5 }}>{funda.description}</p>

        <button
          type="button"
          onClick={handleAdd}
          disabled={disabled}
          className={`mood-btn mood-btn--full ${justAdded ? "mood-btn--amarillo" : ""}`}
        >
          {justAdded && <Check className="size-4" aria-hidden />}
          {label}
        </button>

        {estampas.some((e) => e.slug === funda.slug) && (
          <Link
            href={`${fundasConfig.basePath}/probador?diseno=${funda.slug}&modelo=${model?.slug ?? ""}&tipo=${finish.toLowerCase()}`}
            className="mood-btn mood-btn--amarillo mood-btn--full"
          >
            Probala en 3D
          </Link>
        )}

        {funda.isDemo && (
          <p className="mood-notice">
            Esta funda es de ejemplo para mostrar el diseño: todavía no se puede comprar.
          </p>
        )}

        <ul className="mood-perks">
          <li>⏱️ Lista en hasta {fundasConfig.leadTimeHours} hs (puede ser antes, te avisamos)</li>
          <li>📍 Retiro en el local, sin costo de envío</li>
          <li>💳 3 cuotas sin interés</li>
          <li>↩️ Botón de arrepentimiento disponible</li>
        </ul>
      </div>
    </div>
  );
}
