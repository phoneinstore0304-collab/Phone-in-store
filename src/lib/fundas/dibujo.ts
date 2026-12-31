// Dibujos de fundas para la portada (círculos de modelos y banners). Se arman
// con las medidas reales de cada iPhone, así cada uno muestra su cámara, sus
// botones y su tamaño. Devuelven un SVG listo para usar como `src`.

import { medidasDe, type Camaras } from "@/lib/fundas/probador/modelos";

export type Estampa =
  | "lunares"
  | "tartan"
  | "carita"
  | "corazones"
  | "flores"
  | "rayas-fucsia"
  | "rayas-celeste"
  | "carita-grande"
  | "aura";

// Lienzo en milímetros, igual para todos: así un Pro Max se ve más grande que
// un iPhone 13. Entra el modelo más grande con su funda (proporción 1:2).
const LIENZO = { w: 84, h: 168 };
const BORDE = 1.9; // lo que la funda suma alrededor del equipo
const NEGRO = "#211c1b";

type Patron = { fondo: string; w?: number; h?: number; dibujo: string; defs?: string };

const circulo = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`;

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;

// Repite una figura en el centro y en las cuatro esquinas de la baldosa, así
// queda intercalada en filas y no se corta al repetirse.
const intercalado = (w: number, h: number, figura: (x: number, y: number) => string) =>
  [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]].map(([x, y]) => figura(x, y)).join("");

const corazon = (x: number, y: number) =>
  `<path transform="translate(${x} ${y})" d="M0 5.4C-9-0.6-6.2-7.4-2.6-6.2-1-5.7 0-4.4 0-3.6 0-4.4 1-5.7 2.6-6.2 6.2-7.4 9-0.6 0 5.4Z" fill="#f49ac1"/>`;

const carita = (x: number, y: number, r: number, color: string, grosor: number) =>
  `<g fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round">` +
  `<circle cx="${x}" cy="${y}" r="${r}"/>` +
  `<path d="M${x - r * 0.5} ${y + r * 0.18}Q${x} ${y + r * 0.72} ${x + r * 0.5} ${y + r * 0.18}"/></g>` +
  circulo(x - r * 0.32, y - r * 0.24, r * 0.11, color) +
  circulo(x + r * 0.32, y - r * 0.24, r * 0.11, color);

const flor = (x: number, y: number, giro: number) =>
  `<g transform="translate(${x} ${y}) rotate(${giro})">` +
  [0, 72, 144, 216, 288]
    .map(
      (a) =>
        `<path transform="rotate(${a})" d="M0 0C-3-3-7.4-9-4.6-12.4-2.4-14.6-.6-12.6 0-11.6 .6-12.6 2.4-14.6 4.6-12.4 7.4-9 3-3 0 0Z" fill="#f4f3ec" stroke="#8fc0e6" stroke-width=".7"/>`,
    )
    .join("") +
  circulo(0, 0, 2.2, "#fdc317") +
  "</g>";

const PATRONES: Record<Exclude<Estampa, "carita-grande" | "aura">, Patron> = {
  lunares: {
    fondo: "#7e3a23",
    w: 21,
    h: 32,
    dibujo: intercalado(21, 32, (x, y) => circulo(x, y, 4.6, "#bcd9ec")),
  },
  corazones: { fondo: "#675048", w: 21, h: 30, dibujo: intercalado(21, 30, corazon) },
  carita: {
    fondo: "#fdc317",
    w: 24,
    h: 34,
    dibujo: intercalado(24, 34, (x, y) => carita(x, y, 7, "#675048", 1.3)),
  },
  flores: {
    fondo: "#1d2f6b",
    w: 40,
    h: 56,
    dibujo: intercalado(40, 56, (x, y) => flor(x, y, x === 20 ? 36 : 0)),
  },
  tartan: {
    fondo: "#f8dd6b",
    w: 30,
    h: 30,
    dibujo:
      rect(9, 0, 7, 30, "#27325f", ' opacity=".5"') +
      rect(0, 9, 30, 7, "#27325f", ' opacity=".5"') +
      rect(12, 0, 1.2, 30, "#d8283a") +
      rect(0, 12, 30, 1.2, "#d8283a") +
      rect(24, 0, 1, 30, "#fff", ' opacity=".8"') +
      rect(0, 24, 30, 1, "#fff", ' opacity=".8"'),
  },
  "rayas-fucsia": { fondo: "#e31b63", w: 17, h: 10, dibujo: rect(4.25, 0, 8.5, 10, "#570d1c") },
  "rayas-celeste": {
    fondo: "#4c1426",
    w: 10,
    h: 42,
    dibujo:
      rect(0, 0, 10, 10, "#aed4ea") +
      rect(0, 13, 10, 1.6, "#efe9ee") +
      rect(0, 17, 10, 4.5, "#ee5462") +
      rect(0, 31, 10, 1.6, "#efe9ee") +
      rect(0, 34, 10, 2.4, "#f49395"),
  },
};

// Forma del recorte de la cámara (equipo en mm, con el origen arriba a la
// izquierda mirando la espalda). Los 16 y 17 suman el bulto del flash.
function recorte(camara: Camaras) {
  const { base, flash, tipo } = camara;
  const forma = `<rect x="${base.x1}" y="${base.y1}" width="${base.x2 - base.x1}" height="${base.y2 - base.y1}" rx="${base.r}"/>`;
  return tipo === "doble-vertical" ? `${forma}<circle cx="${flash.x}" cy="${flash.y}" r="6"/>` : forma;
}

function camara(c: Camaras, colorEquipo: string) {
  const forma = recorte(c);
  const lentes = c.lentes
    .map(({ x, y, d }) => {
      const r = d / 2;
      return (
        circulo(x, y, r, "#c9c6c8") +
        circulo(x, y, r - 0.9, "#141215") +
        circulo(x, y, r * 0.52, "#232b4a") +
        circulo(x, y, r * 0.24, "#0b0d18") +
        circulo(x - r * 0.2, y - r * 0.22, r * 0.11, "#fff", ' opacity=".85"')
      );
    })
    .join("");
  return (
    // aro negro de la funda (contorno de la unión de las formas) y el equipo adentro
    `<g fill="${NEGRO}" stroke="${NEGRO}" stroke-width="4" stroke-linejoin="round">${forma}</g>` +
    `<g fill="${colorEquipo}">${forma}</g>` +
    lentes +
    circulo(c.flash.x, c.flash.y, c.flash.d / 2 + 0.6, "#c9c6c8") +
    circulo(c.flash.x, c.flash.y, c.flash.d / 2 - 0.3, "#fbefc4") +
    circulo(c.mic.x, c.mic.y, 0.9, "#141215") +
    (c.lidar ? circulo(c.lidar.x, c.lidar.y, c.lidar.d / 2, "#141215", ' stroke="#c9c6c8" stroke-width=".6"') : "")
  );
}

export function dibujoFunda(slug: string, estampa: Estampa, colorId?: string): string {
  const m = medidasDe(slug);
  const color = m.colores.find((c) => c.id === colorId) ?? m.colores[0];
  const x = (LIENZO.w - m.ancho) / 2;
  const y = (LIENZO.h - m.alto) / 2;
  const cuerpo = (dentro: number, attrs: string) =>
    `<rect x="${dentro - BORDE}" y="${dentro - BORDE}" width="${m.ancho + (BORDE - dentro) * 2}" height="${m.alto + (BORDE - dentro) * 2}" rx="${m.radio + BORDE - dentro}" ${attrs}/>`;

  // Vistos de atrás: volumen y acción a la derecha; encendido y cámara a la izquierda.
  const { accion, subir, bajar, encendido, control } = m.botones;
  const boton = (izquierda: number, b: { y: number; largo: number }) =>
    rect(izquierda, b.y - b.largo / 2, 2, b.largo, NEGRO, ' rx=".9"');
  const botones =
    [accion, subir, bajar].map((b) => boton(m.ancho + BORDE - 1.2, b)).join("") +
    [encendido, control].map((b) => (b ? boton(-BORDE - 0.8, b) : "")).join("");

  let patron = "";
  let fondo: string;
  if (estampa === "carita-grande") {
    fondo =
      rect(-4, -4, m.ancho + 8, m.alto + 8, "#d5aef5") +
      carita(m.ancho / 2, m.alto * 0.63, m.ancho * 0.31, "#675048", 3);
  } else if (estampa === "aura") {
    patron = `<filter id="f" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="11"/></filter>`;
    fondo =
      rect(-4, -4, m.ancho + 8, m.alto + 8, "#fdf4da") +
      `<g filter="url(#f)">${circulo(10, m.alto * 0.45, 22, "#c9a3ee")}${circulo(m.ancho - 6, m.alto * 0.66, 24, "#fdc317")}${circulo(16, m.alto * 0.92, 22, "#c9a3ee")}</g>`;
  } else {
    const p = PATRONES[estampa];
    patron = `<pattern id="p" patternUnits="userSpaceOnUse" x="${m.ancho / 2 - p.w! / 2}" y="6" width="${p.w}" height="${p.h}">${rect(0, 0, p.w!, p.h!, p.fondo)}${p.dibujo}</pattern>`;
    fondo = rect(-4, -4, m.ancho + 8, m.alto + 8, "url(#p)");
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LIENZO.w} ${LIENZO.h}" width="${LIENZO.w * 4}" height="${LIENZO.h * 4}">` +
    `<defs>${patron}<clipPath id="c">${cuerpo(1.3, "")}</clipPath>` +
    `<linearGradient id="l" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>` +
    `<g transform="translate(${x} ${y})">` +
    botones +
    cuerpo(0, `fill="${NEGRO}"`) +
    `<g clip-path="url(#c)">${fondo}` +
    rect(-4, -4, m.ancho + 8, m.alto + 8, "url(#l)") +
    // reflejo en diagonal, como una funda brillosa
    `<path d="M-4 ${m.alto * 0.5}L${m.ancho + 4} ${m.alto * 0.24}V${m.alto * 0.33}L-4 ${m.alto * 0.59}Z" fill="#fff" opacity=".1"/></g>` +
    cuerpo(1.3, `fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".5"`) +
    camara(m.camaras, color.hex) +
    "</g></svg>";

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
