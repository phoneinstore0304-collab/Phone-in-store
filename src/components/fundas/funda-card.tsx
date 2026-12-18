import Link from "next/link";
import { FundaImage } from "@/components/fundas/funda-image";
import { formatPrice } from "@/lib/format";
import { fundasConfig } from "@/config/fundas";
import type { Funda } from "@/lib/fundas/types";

// Colores de fondo de la tarjeta: rotan en orden para dar el look "collage".
const backgrounds = ["lila", "amarillo", "celeste", "crema"] as const;

// Tarjeta de funda. El link cubre toda la tarjeta (posición absoluta) y el
// botón de agregar queda por encima (z-index mayor, ver .mood-add) — así
// toda la tarjeta es clickeable sin meter un <button> dentro de un <a>.
// El hover (levantar + rotar + brillo + segunda foto) es CSS puro, ver
// fundas.css. `index` define el color de fondo y el orden de la cascada.
export function FundaCard({
  funda,
  index,
  modelSlug,
}: {
  funda: Funda;
  index: number;
  modelSlug?: string;
}) {
  const bg = backgrounds[index % backgrounds.length];
  // Al pasar el mouse se ve el acabado mate (o la segunda foto, si no hay mate).
  const first = funda.images[0];
  const second = funda.imagesMate[0] ?? funda.images[1];
  const soldOut = !funda.isDemo && funda.available <= 0;
  // Si viene de ?modelo=, la ficha abre con ese modelo ya elegido.
  const href = `${fundasConfig.basePath}/${funda.slug}${modelSlug ? `?modelo=${modelSlug}` : ""}`;

  return (
    <article className="mood-card mood-rise" style={{ "--i": index % 4 } as React.CSSProperties}>
      <Link
        href={href}
        aria-label={funda.name}
        className="mood-card-link"
      />

      <div
        className={`mood-card-img mood-card-img--${bg} ${
          funda.isDemo || funda.isMockup ? "mood-card-img--contain" : "mood-card-img--cover"
        } ${!funda.isDemo && funda.isMockup ? "mood-card-img--mockup" : ""
        }`}
      >
        {funda.isDemo && <span className="mood-tag mood-tag--demo">EJEMPLO</span>}
        {!funda.isDemo && soldOut && <span className="mood-tag">SIN STOCK</span>}
        <FundaImage
          src={first}
          alt={funda.name}
          className={`mood-img-a ${second ? "mood-has-b" : ""}`}
        />
        {second && <FundaImage src={second} alt="" className="mood-img-b" />}
      </div>

      <h3>{funda.name}</h3>
      <p className="mood-price">
        {formatPrice(funda.price)}
        {/* Cuotas de referencia (precio ÷ 3), igual que en el resto del sitio. */}
        <small>3 cuotas de {formatPrice(funda.price / 3)} sin interés</small>
      </p>
      {/* Hay que elegir tipo y modelo: se hace en la ficha. */}
      <Link href={href} className="mood-add" style={{ textAlign: "center" }}>
        {soldOut ? "Sin stock" : "Elegir opciones"}
      </Link>
    </article>
  );
}
