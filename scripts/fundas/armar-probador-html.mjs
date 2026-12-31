// Arma docs/fundas/probador-mood-case.html: el probador 3D completo en UN solo
// archivo (código, tipografía, logo y estampas adentro), para mandárselo a la
// dueña y que lo abra en el navegador de una compu.
//
//   node scripts/fundas/armar-probador-html.mjs
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const leer = (ruta) => readFileSync(resolve(root, ruta));
const dataUri = (ruta, tipo) => `data:${tipo};base64,${leer(ruta).toString("base64")}`;

const disenos = JSON.parse(leer("scripts/fundas/disenos.json")).map(({ slug, name }) => {
  const estampa = dataUri(`public/fundas/estampas/${slug}.jpg`, "image/jpeg");
  return {
    id: slug,
    slug,
    name,
    price: 35000,
    estampa,
    // sin fotos de carrito: así la estampa va una sola vez en el archivo
    imagen: { BRILLOSA: "", MATE: "" },
    options: [],
    isDemo: true,
  };
});

// Los mismos modelos que carga la migración inicial.
const modelos = [
  ["17-pro-max", "iPhone 17 Pro Max"],
  ["17-pro", "iPhone 17 Pro"],
  ["17", "iPhone 17"],
  ["16", "iPhone 16"],
  ["16-pro", "iPhone 16 Pro"],
  ["15-pro", "iPhone 15 Pro"],
  ["13", "iPhone 13"],
].map(([slug, label]) => ({ id: slug, slug, label }));

const js = await build({
  entryPoints: [resolve(root, "scripts/fundas/probador-standalone.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  tsconfig: resolve(root, "tsconfig.json"),
  loader: { ".css": "empty" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.FUNDAS_CATEGORY_SLUG": "undefined",
  },
});

const fuentes = [
  ["Regular", 400],
  ["Medium", 500],
  ["Bold", 700],
  ["ExtraBold", 800],
  ["Black", 900],
]
  .map(
    ([nombre, peso]) =>
      `@font-face{font-family:Causten;font-weight:${peso};src:url(${dataUri(`src/app/(fundas)/fundas/fonts/Causten-${nombre}.otf`, "font/otf")})}`,
  )
  .join("");

// Lo que en la tienda pone Tailwind (reset) y un par de ajustes propios.
const extra = `
*,*::before,*::after{box-sizing:border-box}
body{margin:0}
h1,p{margin:0}
button{font:inherit;color:inherit;line-height:inherit}
.mood{--font-causten:Causten;line-height:1.5}
.size-4{width:16px;height:16px}
.vista-previa{padding-top:20px;padding-bottom:40px}
.vista-previa header{margin-bottom:14px}
.vista-previa header img{height:52px;width:auto;margin-bottom:8px}
@media (min-width:900px){.vista-previa .mood-prob-escena{top:16px;height:calc(100svh - 190px)}}
`;

const css =
  fuentes +
  leer("src/app/(fundas)/fundas/fundas.css") +
  leer("src/components/fundas/probador.css") +
  extra;

const datos = JSON.stringify({ disenos, modelos, logo: dataUri("public/fundas/logo.png", "image/png") });
// "</script" adentro del código cortaría la etiqueta.
const seguro = (texto) => texto.replaceAll("</script", "<\\/script");

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mood Case — Probador 3D (vista previa)</title>
<style>${css}</style>
</head>
<body>
<div id="app" class="mood"></div>
<script>window.__PROBADOR__=${seguro(datos)}</script>
<script>${seguro(js.outputFiles[0].text)}</script>
</body>
</html>`;

mkdirSync(resolve(root, "docs/fundas"), { recursive: true });
const salida = resolve(root, "docs/fundas/probador-mood-case.html");
writeFileSync(salida, html);
console.log(`Listo: ${salida} (${(html.length / 1e6).toFixed(1)} MB)`);
