import { fundasConfig } from "@/config/fundas";
import type { Funda } from "@/lib/fundas/types";

// Fundas de EJEMPLO para que la sección se vea completa mientras no haya
// productos reales cargados en la categoría "Fundas". No existen en la base:
// no se pueden agregar al carrito (ver FundaAddButton). Cada una usa dos
// ilustraciones de /public/fundas/cases: la normal y la "-b" (el otro color)
// que aparece al pasar el mouse. Se reemplazan solas cuando se cargan
// fundas reales desde el admin.
const demo = (art: string, name: string, description: string): Funda => ({
  id: `demo-${art}`,
  slug: art,
  name,
  description,
  price: fundasConfig.price,
  images: [`/fundas/cases/${art}.svg`, `/fundas/cases/${art}-b.svg`],
  imagesMate: [],
  options: [],
  available: 0,
  isMockup: true,
  isDemo: true,
});

const texto =
  "Funda de ejemplo para mostrar el diseño de la sección. Cuando se carguen las fundas reales desde el panel de administración, van a aparecer acá con sus fotos y precios.";

export const demoFundas: Funda[] = [
  demo("lunares-chocolate", "Funda Lunares Chocolate", texto),
  demo("tartan-amarillo", "Funda Tartán Amarillo", texto),
  demo("carita", "Funda Carita Mood", texto),
  demo("corazones", "Funda Corazones Rosa", texto),
  demo("flores", "Funda Flores Azules", texto),
  demo("rayas-bordo", "Funda Rayas Bordó", texto),
  demo("damero", "Funda Damero Lila", texto),
  demo("aura", "Funda Aura Pastel", texto),
  demo("olas", "Funda Olas Celeste", texto),
  demo("rayas-rosa", "Funda Rayas Rosa", texto),
  demo("sonrisa", "Funda Sonrisa Amarilla", texto),
  demo("lunares-lila", "Funda Lunares Lila", texto),
];
