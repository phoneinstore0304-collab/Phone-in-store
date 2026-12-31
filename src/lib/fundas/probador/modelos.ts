// Medidas y disposición de cámaras de cada iPhone, para armar el modelo 3D del
// probador. Las medidas están en centímetros (alto/ancho/grosor aproximados de
// cada equipo). Los colores del celular son genéricos: es una vista
// ilustrativa, no una reproducción exacta.

export type TipoCamara =
  | "doble-diagonal" // iPhone 13
  | "doble-vertical" // iPhone 16 / 17
  | "triple" // 15 Pro / 16 Pro (módulo cuadrado)
  | "barra"; // 17 Pro / Pro Max (meseta a todo el ancho)

export type MedidasModelo = {
  ancho: number;
  alto: number;
  grosor: number;
  radio: number; // esquinas
  camara: TipoCamara;
};

const MEDIDAS: Record<string, MedidasModelo> = {
  "17-pro-max": { ancho: 7.8, alto: 16.34, grosor: 0.88, radio: 1.25, camara: "barra" },
  "17-pro": { ancho: 7.19, alto: 15.0, grosor: 0.88, radio: 1.2, camara: "barra" },
  "17": { ancho: 7.15, alto: 14.96, grosor: 0.8, radio: 1.15, camara: "doble-vertical" },
  "16": { ancho: 7.16, alto: 14.76, grosor: 0.78, radio: 1.1, camara: "doble-vertical" },
  "16-pro": { ancho: 7.15, alto: 14.96, grosor: 0.83, radio: 1.15, camara: "triple" },
  "15-pro": { ancho: 7.06, alto: 14.66, grosor: 0.83, radio: 1.1, camara: "triple" },
  "13": { ancho: 7.15, alto: 14.67, grosor: 0.77, radio: 0.95, camara: "doble-diagonal" },
};

// Los modelos se pueden agregar desde el panel: si aparece uno que no está en
// la tabla, se usa una forma parecida según el nombre del slug.
export function medidasDe(slug: string): MedidasModelo {
  const conocidas = MEDIDAS[slug];
  if (conocidas) return conocidas;
  const base = slug.includes("pro") ? MEDIDAS["16-pro"] : MEDIDAS["16"];
  if (slug.includes("max") || slug.includes("plus")) {
    return { ...base, ancho: 7.77, alto: 16.1 };
  }
  return base;
}

export const COLORES_CELULAR = [
  { id: "negro", nombre: "Negro", hex: "#35363a" },
  { id: "blanco", nombre: "Blanco", hex: "#e8e6e1" },
  { id: "natural", nombre: "Natural", hex: "#b7afa3" },
  { id: "desierto", nombre: "Desierto", hex: "#c3a58f" },
  { id: "azul", nombre: "Azul", hex: "#40506e" },
] as const;

export type ColorCelularId = (typeof COLORES_CELULAR)[number]["id"];
