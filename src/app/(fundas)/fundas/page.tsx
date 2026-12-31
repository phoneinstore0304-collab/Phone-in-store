import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FundaCard } from "@/components/fundas/funda-card";
import { FundaImage } from "@/components/fundas/funda-image";
import { fundasConfig } from "@/config/fundas";
import { dibujoFunda, type Estampa } from "@/lib/fundas/dibujo";
import { getFundaModels, getFundasCatalog } from "@/lib/queries/fundas";
import { getSiteUrl } from "@/lib/site-url";

const base = fundasConfig.basePath;

// Siempre dinámica: muestra fundas y stock reales de la base. Sin esto Next
// la prerenderiza en el build y no se enteraría de fundas nuevas ni de
// cambios de stock hasta el próximo deploy.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: `${fundasConfig.brand} — ${fundasConfig.slogan}` },
  description: fundasConfig.description,
  alternates: { canonical: base },
  openGraph: {
    title: `${fundasConfig.brand} — fundas para iPhone`,
    description: fundasConfig.description,
    url: base,
    images: ["/fundas/hero.jpg"],
  },
};

// Ilustraciones decorativas de los círculos de modelos y de los banners
// (son arte de la marca, no productos): se dibujan con las medidas reales de
// cada iPhone. Colores de fondo en orden de la paleta.
const modelStyles: { bg: string; estampa: Estampa }[] = [
  { bg: "var(--mood-amarillo)", estampa: "lunares" },
  { bg: "var(--mood-lila)", estampa: "tartan" },
  { bg: "var(--mood-celeste)", estampa: "rayas-fucsia" },
  { bg: "var(--mood-amarillo)", estampa: "corazones" },
  { bg: "var(--mood-lila)", estampa: "flores" },
  { bg: "var(--mood-celeste)", estampa: "carita" },
  { bg: "var(--mood-amarillo)", estampa: "rayas-celeste" },
];

// Color del equipo que asoma en el recorte de la cámara (si el modelo no lo
// tiene, se usa su primer color).
const colorModelo: Record<string, string> = {
  "18-pro-max": "borgona",
  "18-pro": "glaciar",
  "17-pro-max": "naranja",
  "17-pro": "azul",
  "17": "lavanda",
  "16": "ultramar",
  "16-pro": "desierto",
  "15-pro": "natural",
  "13": "azul",
};

const marqueeItems = ["mood case ☺", "fundas para tu iPhone", "mood case ☺", "elegí tu mood"];

export default async function FundasHomePage() {
  const [{ fundas, isDemo }, models] = await Promise.all([getFundasCatalog(), getFundaModels()]);
  const featured = fundas.slice(0, 8);

  // Datos estructurados de la marca (schema.org) para buscadores.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: fundasConfig.brand,
    description: fundasConfig.description,
    url: `${getSiteUrl()}${base}`,
    logo: `${getSiteUrl()}/fundas/logo.png`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* ---------- Hero ---------- */}
      <section className="mood-hero" aria-labelledby="hero-titulo">
        <div className="mood-hero-txt">
          <h1 id="hero-titulo">
            Las fundas que <em>buscabas</em> en un <span>solo lugar</span>
          </h1>
          <p>Diseños para todos los moods. Elegí tu iPhone y encontrá tu funda.</p>
          <Link href={`${base}/catalogo`} className="mood-btn">
            Ver las fundas
          </Link>
        </div>
        <div className="mood-hero-art">
          <Image
            src="/fundas/hero.jpg"
            alt="Seis fundas para iPhone con estampados de lunares, rayas, tartán y flores sobre un fondo amarillo"
            fill
            priority
            sizes="(min-width: 900px) 50vw, 100vw"
          />
        </div>
      </section>

      {/* ---------- Cinta ---------- */}
      <div className="mood-strip" aria-hidden>
        <div className="mood-strip-track">
          {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((text, i) => (
            <b key={i}>{text}</b>
          ))}
        </div>
      </div>

      <div className="mood-wrap">
        {/* ---------- Por modelo ---------- */}
        <section id="modelos" aria-labelledby="modelos-titulo">
          <div className="mood-sechead">
            <h2 id="modelos-titulo">Elegí por modelo</h2>
            <Link href={`${base}/catalogo`}>Ver todas</Link>
          </div>
          <div className="mood-models">
            {models.map((model, i) => {
              const style = modelStyles[i % modelStyles.length];
              return (
                <Link
                  key={model.slug}
                  href={`${base}/catalogo?modelo=${model.slug}`}
                  className="mood-model mood-rise"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <div className="mood-model-c" style={{ background: style.bg }}>
                    <Image
                      src={dibujoFunda(model.slug, style.estampa, colorModelo[model.slug])}
                      alt=""
                      width={150}
                      height={300}
                      unoptimized
                    />
                  </div>
                  {model.label}
                </Link>
              );
            })}
            <Link href={`${base}/catalogo`} className="mood-model mood-rise" style={{ "--i": 5 } as React.CSSProperties}>
              <div className="mood-model-c" style={{ background: "var(--mood-celeste)" }}>
                <Image src={dibujoFunda("18-pro", "aura", "plata")} alt="" width={150} height={300} unoptimized />
              </div>
              Todas
            </Link>
          </div>
        </section>

        {/* ---------- Más elegidas ---------- */}
        <section aria-labelledby="elegidas-titulo">
          <div className="mood-sechead">
            <h2 id="elegidas-titulo">Las más elegidas</h2>
            <Link href={`${base}/catalogo`}>Ver todas</Link>
          </div>
          <div className="mood-grid">
            {featured.map((funda, i) => (
              <FundaCard key={funda.id} funda={funda} index={i} />
            ))}
          </div>
          {isDemo && (
            <p className="mood-notice" style={{ marginTop: 20 }}>
              Estas fundas son de ejemplo. Cuando se carguen las fundas reales en la
              categoría «Fundas» del panel de administración, aparecen acá solas.
            </p>
          )}
        </section>

        {/* ---------- Banners ---------- */}
        <section className="mood-collage" aria-label="Colecciones destacadas">
          <Link href={`${base}/catalogo`} className="mood-bn mood-rise" style={{ background: "var(--mood-amarillo)" }}>
            <div className="mood-bn-art">
              <FundaImage src={dibujoFunda("18-pro-max", "carita-grande", "glaciar")} alt="" sizes="200px" />
            </div>
            <h3>Nuevos<br />diseños</h3>
            <p>Lo último que llegó a Mood Case.</p>
            <span className="mood-pill">Descubrir</span>
          </Link>
          <Link href={`${base}/catalogo`} className="mood-bn mood-rise" style={{ background: "var(--mood-lila)", "--i": 1 } as React.CSSProperties}>
            <div className="mood-bn-art">
              <FundaImage src={dibujoFunda("17-pro", "flores", "plata")} alt="" sizes="200px" />
            </div>
            <h3>Flores<br />&amp; color</h3>
            <p>Estampas que te levantan el día.</p>
            <span className="mood-pill">Ver colección</span>
          </Link>
          <Link href={`${base}/catalogo`} className="mood-bn mood-rise" style={{ background: "var(--mood-celeste)", "--i": 2 } as React.CSSProperties}>
            <div className="mood-bn-art">
              <FundaImage src={dibujoFunda("17", "lunares", "salvia")} alt="" sizes="200px" />
            </div>
            <h3>Lunares<br />&amp; rayas</h3>
            <p>Clásicos que nunca fallan.</p>
            <span className="mood-pill">Ver colección</span>
          </Link>
        </section>

        <section className="mood-wide mood-rise" aria-labelledby="wide-titulo">
          <div className="mood-wide-t">
            <h2 id="wide-titulo">Tu iPhone,<br />tu mood ☺</h2>
            <p>Diseños que no encontrás en otro lado, todos en un solo lugar.</p>
            <Link href={`${base}/catalogo`} className="mood-btn">
              Ver todas las fundas
            </Link>
          </div>
          <div className="mood-wide-i" aria-hidden>
            <div><FundaImage src={dibujoFunda("16", "corazones", "rosa")} alt="" sizes="200px" /></div>
            <div><FundaImage src={dibujoFunda("18-pro", "carita", "borgona")} alt="" sizes="200px" /></div>
            <div><FundaImage src={dibujoFunda("16-pro", "tartan", "natural")} alt="" sizes="200px" /></div>
          </div>
        </section>

        {/* ---------- Beneficios (solo lo que el checkout realmente ofrece) ---------- */}
        <section className="mood-trust" aria-label="Beneficios">
          <div className="mood-rise"><b aria-hidden>📍</b>Retiro en el local</div>
          <div className="mood-rise" style={{ "--i": 1 } as React.CSSProperties}><b aria-hidden>💳</b>3 cuotas sin interés</div>
          <div className="mood-rise" style={{ "--i": 2 } as React.CSSProperties}><b aria-hidden>🔒</b>Pagás con Mercado Pago</div>
          <div className="mood-rise" style={{ "--i": 3 } as React.CSSProperties}><b aria-hidden>↩️</b>Botón de arrepentimiento</div>
        </section>
      </div>
    </>
  );
}
