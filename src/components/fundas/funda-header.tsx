import Image from "next/image";
import Link from "next/link";
import { FundaCartButton } from "@/components/fundas/funda-cart-button";
import { fundasConfig } from "@/config/fundas";
import type { FundaModel } from "@/lib/fundas/types";

const base = fundasConfig.basePath;

// Barra de anuncio + header de Mood Case (logo centrado en desktop, nav a
// la izquierda y el carrito compartido a la derecha). En mobile la nav pasa
// a una fila de chips que se desliza, sin menú hamburguesa (menos JS).
export function FundaHeader({ models }: { models: FundaModel[] }) {
  return (
    <>
      <div className="mood-ann">
        Retiro en el local · <b>3 cuotas sin interés</b> · Fundas para todos tus moods
      </div>

      <header className="mood-header">
        <div className="mood-wrap mood-header-in">
          <Link href={base} className="mood-logo" aria-label={`${fundasConfig.brand}, ir al inicio`}>
            <Image
              src="/fundas/logo.png"
              alt={fundasConfig.brand}
              width={590}
              height={211}
              priority
            />
          </Link>

          <nav aria-label="Principal" className="mood-nav">
            <Link href={`${base}/catalogo`}>Todas las fundas</Link>
            <Link href={`${base}/probador`}>Probador 3D</Link>
            <Link href={`${base}#modelos`}>Por modelo</Link>
            <Link href="/">Phone in Store</Link>
          </nav>

          <div className="mood-cart-wrap" style={{ justifySelf: "end" }}>
            <FundaCartButton />
          </div>
        </div>

        <nav aria-label="Modelos" className="mood-chips">
          <Link href={`${base}/probador`}>✨ Probador 3D</Link>
          <Link href={`${base}/catalogo`}>Todas</Link>
          {models.map((model) => (
            <Link key={model.slug} href={`${base}/catalogo?modelo=${model.slug}`}>
              {model.label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
