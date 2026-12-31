// Medidas, colores, materiales y cámaras de cada iPhone, para armar el modelo 3D
// del probador.
//
// - Medidas, cámaras y botones: planos oficiales de Apple ("Dimensional
//   Drawings"), en developer.apple.com/download/files/accessories/
//   dimensional-drawings/<modelo>.pdf. Van en MILÍMETROS, igual que en el plano.
// - Colores: muestras de apple.com/iphone/compare.
// Consultados el 31/12/2026. Dos cosas no tienen cota en los planos y están
// estimadas a partir del dibujo: la parte plana de la meseta del 17 Pro y la
// posición del LiDAR del 15 Pro y el 16 Pro.

export type TipoCamara =
  | "doble-diagonal" // iPhone 13
  | "doble-vertical" // iPhone 16 / 17
  | "triple" // 15 Pro / 16 Pro (módulo cuadrado)
  | "barra"; // 17 Pro / Pro Max (meseta a todo el ancho)

// De qué está hecho el equipo (cambia cómo le pega la luz).
export type Material =
  | "aluminio" // 17 Pro: aluminio anodizado mate
  | "titanio" // 15 Pro / 16 Pro: marco de titanio, espalda de vidrio mate
  | "vidrio-mate" // 16 / 17: marco de aluminio, vidrio de color mate
  | "vidrio-brillante"; // 13: marco de aluminio, vidrio brillante

export type ColorCelular = { id: string; nombre: string; hex: string };

// Posiciones mirando el celular de atrás: x desde el borde izquierdo, y desde
// el borde de arriba.
export type Circulo = { x: number; y: number; d: number };
export type Zona = { x1: number; x2: number; y1: number; y2: number; r: number };

export type Camaras = {
  tipo: TipoCamara;
  base: Zona; // donde arranca el relieve, sobre la espalda
  plano: Zona; // parte plana de arriba
  alto: number; // cuánto sobresale la meseta de la espalda
  vidrio: number; // cuánto sobresalen las lentes de la espalda
  lentes: Circulo[];
  flash: Circulo;
  mic: Circulo;
  lidar?: Circulo;
};

// Botones: distancia del centro al borde de arriba, y largo.
export type Boton = { y: number; largo: number };
export type Botones = {
  accion: Boton; // en el 13 es la tecla de silencio
  subir: Boton;
  bajar: Boton;
  encendido: Boton;
  control?: Boton; // "Control de cámara", del 16 en adelante
};

export type MedidasModelo = {
  ancho: number;
  alto: number;
  grosor: number;
  radio: number; // esquinas
  material: Material;
  camaras: Camaras;
  botones: Botones;
  colores: ColorCelular[];
  isla?: number; // ancho de la isla dinámica, si es distinta de la habitual
};

const color = (id: string, nombre: string, hex: string): ColorCelular => ({ id, nombre, hex });

const COLORES_18_PRO = [
  color("borgona", "Borgoña", "#4d1821"),
  color("glaciar", "Glaciar", "#e8f2ff"),
  color("plata", "Plata", "#f7f7f7"),
  color("negro", "Negro", "#3c3c3c"),
];
const COLORES_17_PRO = [
  color("plata", "Plata", "#f5f5f5"),
  color("naranja", "Naranja cósmico", "#f77e2d"),
  color("azul", "Azul profundo", "#32374a"),
];
const COLORES_17 = [
  color("lavanda", "Lavanda", "#dfceea"),
  color("salvia", "Salvia", "#a9b689"),
  color("neblina", "Azul neblina", "#96aed1"),
  color("blanco", "Blanco", "#f5f5f5"),
  color("negro", "Negro", "#353839"),
];
const COLORES_16 = [
  color("ultramar", "Azul ultramar", "#9aadf6"),
  color("verde", "Verde azulado", "#b0d4d2"),
  color("rosa", "Rosa", "#f2adda"),
  color("blanco", "Blanco", "#fafafa"),
  color("negro", "Negro", "#3c4042"),
];
const COLORES_16_PRO = [
  color("desierto", "Titanio del desierto", "#bfa48f"),
  color("natural", "Titanio natural", "#c2bcb2"),
  color("blanco", "Titanio blanco", "#f2f1ed"),
  color("negro", "Titanio negro", "#3c3c3d"),
];
const COLORES_15_PRO = [
  color("natural", "Titanio natural", "#837f7d"),
  color("azul", "Titanio azul", "#2f4452"),
  color("blanco", "Titanio blanco", "#dddddd"),
  color("negro", "Titanio negro", "#1b1b1b"),
];
const COLORES_13 = [
  color("medianoche", "Medianoche", "#232a31"),
  color("estelar", "Blanco estelar", "#faf6f2"),
  color("azul", "Azul", "#276787"),
  color("rosa", "Rosa", "#faddd7"),
  color("verde", "Verde", "#394c38"),
  color("rojo", "Rojo", "#bf0013"),
];

const c = (x: number, y: number, d: number): Circulo => ({ x, y, d });
const zona = (x1: number, x2: number, y1: number, y2: number, r: number): Zona => ({ x1, x2, y1, y2, r });
const b = (y: number, largo: number): Boton => ({ y, largo });

// 17 Pro y Pro Max: meseta a casi todo el ancho; flash y LiDAR a la derecha.
const meseta17 = (ancho: number): Camaras => ({
  tipo: "barra",
  base: zona(1.4, ancho - 1.4, 1.5, 47, 13),
  plano: zona(4.6, ancho - 4.6, 5.4, 43, 11),
  alto: 2.55,
  vidrio: 4.43,
  lentes: [c(14.37, 14.37, 16.2), c(14.37, 33.61, 16.2), c(32.36, 23.99, 16.2)],
  flash: c(ancho - 13.82, 13.82, 6.8),
  mic: c(ancho - 13.82, 23.99, 1.05),
  lidar: c(ancho - 13.82, 34.16, 6.65),
});

// 18 Pro y Pro Max: misma barra que el 17 Pro, con lentes más grandes y que
// sobresalen más.
const meseta18 = (ancho: number): Camaras => ({
  ...meseta17(ancho),
  alto: 2.78,
  vidrio: 4.89,
  lentes: [c(14.37, 14.37, 16.58), c(14.37, 33.61, 16.58), c(32.49, 23.99, 16.58)],
  flash: c(ancho - 13.82, 13.82, 6.9),
  mic: c(ancho - 13.82, 23.99, 1.15),
  lidar: c(ancho - 13.82, 34.16, 6.9),
});

// 16 y 17: dos lentes en una píldora vertical, flash afuera.
const pildora = (flashX: number, vidrio: number, alto: number): Camaras => ({
  tipo: "doble-vertical",
  base: zona(1.15, 26.1, 1.3, 43.65, 12.4),
  plano: zona(4.2, 23.2, 4.6, 40.4, 9.5),
  alto,
  vidrio,
  lentes: [c(13.62, 13.62, 16), c(13.62, 31.34, 16)],
  flash: c(flashX, 22.48, 6.28),
  mic: c(20.54, 22.48, 1),
});

// 15 Pro y 16 Pro: módulo cuadrado de tres lentes.
const triple = (vidrio: number): Camaras => ({
  tipo: "triple",
  base: zona(1.04, 45.22, 1.04, 46.54, 13),
  plano: zona(5, 41.3, 5.2, 42.6, 10),
  alto: 2.05,
  vidrio,
  lentes: [c(14.17, 14.17, 16.2), c(14.17, 33.41, 16.2), c(32.16, 23.79, 16.2)],
  flash: c(32.16, 10.22, 6.92),
  mic: c(37.98, 34.14, 0.9),
  lidar: c(31.6, 37.4, 6.4),
});

const BOTONES_16_17: Botones = {
  accion: b(34.08, 6.9),
  subir: b(48.23, 11.2),
  bajar: b(62.43, 11.2),
  encendido: b(55.33, 17.7),
  control: b(98.2, 17.1),
};

const BOTONES_17_PRO: Botones = {
  accion: b(34.28, 6.9),
  subir: b(48.43, 11.2),
  bajar: b(62.63, 11.2),
  encendido: b(55.53, 17.7),
  control: b(98.4, 17.1),
};

const MEDIDAS: Record<string, MedidasModelo> = {
  // Los botones de los 18 Pro están en el mismo lugar que en los 17 Pro.
  "18-pro-max": {
    ancho: 77.98, alto: 163.43, grosor: 8.75, radio: 12.5, material: "aluminio",
    camaras: meseta18(77.98),
    botones: { ...BOTONES_17_PRO, control: b(111.82, 17.1) },
    colores: COLORES_18_PRO,
    isla: 15.7,
  },
  "18-pro": {
    ancho: 71.85, alto: 150.01, grosor: 8.75, radio: 12, material: "aluminio",
    camaras: meseta18(71.85),
    botones: BOTONES_17_PRO,
    colores: COLORES_18_PRO,
    isla: 15.7,
  },
  "17-pro-max": {
    ancho: 77.98, alto: 163.43, grosor: 8.75, radio: 12.5, material: "aluminio",
    camaras: meseta17(77.98),
    botones: { ...BOTONES_17_PRO, control: b(111.82, 17.1) },
    colores: COLORES_17_PRO,
  },
  "17-pro": {
    ancho: 71.85, alto: 150.01, grosor: 8.75, radio: 12, material: "aluminio",
    camaras: meseta17(71.85),
    botones: BOTONES_17_PRO,
    colores: COLORES_17_PRO,
  },
  "17": {
    ancho: 71.45, alto: 149.61, grosor: 7.95, radio: 12, material: "vidrio-mate",
    camaras: pildora(30.41, 3.45, 1.78),
    botones: BOTONES_16_17,
    colores: COLORES_17,
  },
  "16": {
    ancho: 71.63, alto: 147.64, grosor: 7.81, radio: 11, material: "vidrio-mate",
    camaras: pildora(30.01, 3.48, 1.85),
    botones: { ...BOTONES_16_17, control: b(96.23, 17.1) },
    colores: COLORES_16,
  },
  "16-pro": {
    ancho: 71.45, alto: 149.61, grosor: 8.25, radio: 12, material: "titanio",
    camaras: triple(4.28),
    botones: { ...BOTONES_16_17, control: b(98.19, 17.1) },
    colores: COLORES_16_PRO,
  },
  "15-pro": {
    ancho: 70.6, alto: 146.61, grosor: 8.25, radio: 11, material: "titanio",
    camaras: triple(3.78),
    botones: { accion: b(31.67, 6), subir: b(45.22, 11.2), bajar: b(59.42, 11.2), encendido: b(56.17, 17.7) },
    colores: COLORES_15_PRO,
  },
  "13": {
    ancho: 71.52, alto: 146.7, grosor: 7.65, radio: 10, material: "vidrio-brillante",
    camaras: {
      tipo: "doble-diagonal",
      base: zona(1.15, 35.12, 1.15, 35.12, 11),
      plano: zona(4.2, 32, 4.2, 32, 8.5),
      alto: 1.5,
      vidrio: 2.59,
      lentes: [c(11.88, 11.88, 13.69), c(24.24, 24.24, 13.69)],
      flash: c(26.11, 10.01, 6.28),
      mic: c(10.43, 25.69, 2.4),
    },
    botones: { accion: b(32.22, 5.8), subir: b(45.53, 11.6), bajar: b(59.53, 11.6), encendido: b(52.53, 18.1) },
    colores: COLORES_13,
  },
};

// Los modelos se pueden agregar desde el panel: si aparece uno que no está en
// la tabla, se usa una forma parecida según el nombre del slug.
export function medidasDe(slug: string): MedidasModelo {
  const conocidas = MEDIDAS[slug];
  if (conocidas) return conocidas;
  const base = slug.includes("pro") ? MEDIDAS["16-pro"] : MEDIDAS["16"];
  if (slug.includes("max") || slug.includes("plus")) {
    return { ...base, ancho: 77.6, alto: 160.9 };
  }
  return base;
}
