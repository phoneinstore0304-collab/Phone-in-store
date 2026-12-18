// Formas planas que usan los componentes de /fundas (venga de la base o del
// catálogo de ejemplo). Son campos planos (price ya es number) porque el
// Decimal de Prisma no se puede pasar de Server a Client Component.

export type Finish = "MATE" | "BRILLOSA";

export const finishLabel: Record<Finish, string> = { MATE: "Mate", BRILLOSA: "Brillosa" };

// Modelo de iPhone con su stock de fundas lisas (compartido entre diseños).
export type FundaModel = {
  id: string;
  slug: string; // va en la URL: ?modelo=16-pro
  label: string; // "iPhone 16 Pro"
  mate: number;
  brillosa: number;
};

// Una combinación (tipo, modelo) de un diseño y cuántas hay para comprar.
// available = lisas compartidas + ya hechas de ESE diseño; ready = cuántas
// de esas ya tienen el diseño aplicado.
export type FundaOption = {
  finish: Finish;
  modelId: string;
  available: number;
  ready: number;
};

export type Funda = {
  // id del producto "espejo" (es el productId que entiende el carrito).
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  // Fotos del diseño en brillosa (la primera = principal) y en mate. Si no
  // hay fotos mate se usan las de brillosa.
  images: string[];
  imagesMate: string[];
  // Una fila por (tipo, modelo) activo. Vacío en las fundas de ejemplo.
  options: FundaOption[];
  // Total comprable (suma de options); 0 = sin stock en todo.
  available: number;
  // true = las imágenes son mockups con fondo transparente (WebP/PNG/SVG), no
  // fotos (JPG): se muestran enteras (contain) sobre el color de la tarjeta.
  isMockup: boolean;
  // true = funda de ejemplo (no existe en la base): no se puede comprar.
  isDemo: boolean;
};
