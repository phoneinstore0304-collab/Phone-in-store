import type { Metadata } from "next";
import localFont from "next/font/local";
import { FundaHeader } from "@/components/fundas/funda-header";
import { FundaFooter } from "@/components/fundas/funda-footer";
// Carrito compartido: es el mismo CartDrawer del storefront. Se ve con los
// colores de Mood Case porque `.mood` redefine los tokens de shadcn (ver fundas.css).
import { CartDrawer } from "@/components/cart/cart-drawer";
import { fundasConfig } from "@/config/fundas";
import { getFundaModels } from "@/lib/queries/fundas";
import "./fundas.css";

// El stock cambia con cada venta y la base no existe en el build: nunca prerenderizar.
export const dynamic = "force-dynamic";

// Causten: la tipografía de la marca (archivos .otf que mandó el equipo de
// diseño). Se aplica solo dentro de `.mood`.
const causten = localFont({
  src: [
    { path: "./fonts/Causten-Regular.otf", weight: "400", style: "normal" },
    { path: "./fonts/Causten-Medium.otf", weight: "500", style: "normal" },
    { path: "./fonts/Causten-MediumOblique.otf", weight: "500", style: "italic" },
    { path: "./fonts/Causten-SemiBold.otf", weight: "600", style: "normal" },
    { path: "./fonts/Causten-Bold.otf", weight: "700", style: "normal" },
    { path: "./fonts/Causten-ExtraBold.otf", weight: "800", style: "normal" },
    { path: "./fonts/Causten-Black.otf", weight: "900", style: "normal" },
  ],
  variable: "--font-causten",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${fundasConfig.brand} — fundas para iPhone`,
    template: `%s | ${fundasConfig.brand}`,
  },
  description: fundasConfig.description,
  openGraph: {
    siteName: fundasConfig.brand,
    locale: "es_AR",
    type: "website",
  },
};

// Layout propio de la sección /fundas: header, footer, tipografía y tema
// distintos del storefront principal. El <html> y el <body> vienen del
// layout raíz (src/app/layout.tsx), así que acá solo se envuelve en `.mood`.
export default async function FundasLayout({ children }: { children: React.ReactNode }) {
  const models = await getFundaModels();
  return (
    <div className={`${causten.variable} mood`}>
      <FundaHeader models={models} />
      <main id="contenido" style={{ flex: 1 }}>
        {children}
      </main>
      <FundaFooter />
      <CartDrawer />
    </div>
  );
}
