// Genera los mockups realistas de las fundas de Mood Case a partir de las
// estampas planas (public/fundas/estampas/<slug>.jpg).
//
// Por cada diseño crea, en public/fundas/disenos/, 6 imágenes WebP con fondo
// transparente: {slug}-{brillosa|mate}-{frente|3-4|detalle}.webp
//   - brillosa: reflejo especular marcado, bordes con brillo, colores vivos.
//   - mate: sin reflejo, luz difusa y grano fino (se nota el acabado).
//
// Uso (desde la raíz del proyecto):
//   node scripts/fundas/render-mockups.mjs              # todos los diseños
//   node scripts/fundas/render-mockups.mjs vichy-rosa   # solo uno
//
// Agregar un diseño nuevo: copiar su estampa a public/fundas/estampas/<slug>.jpg,
// sumarlo a scripts/fundas/disenos.json y correr el comando. Usa el Chrome
// instalado en la compu (playwright-core) y sharp para convertir a WebP.

import { chromium } from "playwright-core";
import sharp from "sharp";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";

const root = resolve(import.meta.dirname, "../..");
const designs = JSON.parse(readFileSync(resolve(root, "scripts/fundas/disenos.json"), "utf8"));
const only = process.argv.slice(2);
const outDir = resolve(root, "public/fundas/disenos");
mkdirSync(outDir, { recursive: true });

const W = 1000;
const H = 1250;
// Medidas de la funda (proporción de un iPhone ~ 71,5 × 147 mm).
const CW = 410;
const CH = 845;
const RADIUS = 62;

// Color promedio de la estampa, oscurecido: es el canto (grosor) de la funda.
async function edgeColor(file) {
  const { dominant } = await sharp(file).stats();
  const k = 0.62;
  return `rgb(${Math.round(dominant.r * k)}, ${Math.round(dominant.g * k)}, ${Math.round(dominant.b * k)})`;
}

const NOISE = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0'/></filter><rect width='300' height='300' filter='url(#n)'/></svg>`,
);

function html({ patternUrl, finish, view, edge }) {
  const gloss = finish === "brillosa";
  const transform = {
    frente: "scale(1.2)",
    "3-4": "translate(14px, 4px) scale(1.1) rotateY(-30deg) rotateX(6deg) rotateZ(-3deg)",
    detalle: "translate(-184px, -122px) scale(1.9)",
  }[view];

  // Grosor de la funda (solo se ve en la vista 3/4): capas apiladas hacia atrás.
  const layers = Array.from({ length: 18 }, (_, i) => {
    const shade = 1 - i * 0.012;
    return `<div class="thick" style="transform:translateZ(${-(i + 1)}px);filter:brightness(${shade})"></div>`;
  }).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  html,body{margin:0;background:transparent}
  .stage{width:${W}px;height:${H}px;position:relative;overflow:hidden}
  .fx{position:absolute;inset:0;filter:drop-shadow(0 34px 26px rgba(70,44,30,${gloss ? ".30" : ".26"})) drop-shadow(0 6px 6px rgba(70,44,30,.22))}
  .persp{position:absolute;inset:0;perspective:2300px;perspective-origin:50% 45%}
  .scene{position:absolute;left:${(W - CW) / 2}px;top:${(H - CH) / 2 - 10}px;width:${CW}px;height:${CH}px;transform-style:preserve-3d;transform-origin:${view === "detalle" ? "0 0" : "50% 50%"};transform:${transform}}
  .thick{position:absolute;inset:0;border-radius:${RADIUS}px;background:${edge}}
  .btn{position:absolute;width:9px;border-radius:4px;background:linear-gradient(90deg,#0003,#fff3 50%,#0003),${edge};transform:translateZ(-9px)}
  .case{position:absolute;inset:0;border-radius:${RADIUS}px;overflow:hidden;
    background:url("${patternUrl}") center/cover no-repeat;
    filter:${gloss ? "saturate(1.1) contrast(1.06)" : "saturate(.9) contrast(.94) brightness(1.02)"}}
  .case>*{position:absolute}
  .fill{inset:0}
  /* luz general: arriba-izquierda clara, abajo-derecha en sombra */
  .light{inset:0;background:linear-gradient(135deg,rgba(255,255,255,${gloss ? ".26" : ".16"}) 0%,rgba(255,255,255,0) 38%,rgba(0,0,0,0) 58%,rgba(20,10,5,${gloss ? ".30" : ".24"}) 100%)}
  /* curvatura de los bordes (la funda se "dobla" hacia el canto) */
  .curve{inset:0;border-radius:${RADIUS}px;box-shadow:inset 0 0 38px 4px rgba(0,0,0,${gloss ? ".24" : ".2"}),inset 0 0 0 2px rgba(255,255,255,${gloss ? ".4" : ".22"}),inset 0 4px 7px rgba(255,255,255,${gloss ? ".38" : ".2"}),inset 0 -5px 9px rgba(0,0,0,.26)}
  /* labio levantado que rodea la tapa */
  .lip{inset:11px;border-radius:${RADIUS - 11}px;box-shadow:0 0 0 1px rgba(0,0,0,.2),inset 0 0 0 1px rgba(255,255,255,.26),0 1px 0 1px rgba(255,255,255,.18)}
  /* grano: más marcado en mate */
  .grain{inset:0;background:url("data:image/svg+xml,${NOISE}");mix-blend-mode:overlay;opacity:${gloss ? ".10" : ".42"}}
  /* BRILLOSA: reflejo especular en diagonal + destello de ventana */
  .spec{inset:-20%;background:linear-gradient(112deg,transparent 31%,rgba(255,255,255,.0) 33%,rgba(255,255,255,.46) 40%,rgba(255,255,255,.08) 47%,transparent 50%,transparent 58%,rgba(255,255,255,.22) 63%,transparent 67%);mix-blend-mode:screen;filter:blur(1.6px)}
  .glare{left:-40px;top:-40px;width:340px;height:420px;background:radial-gradient(ellipse at 30% 25%,rgba(255,255,255,.38),rgba(255,255,255,0) 62%);mix-blend-mode:screen}
  .glint{inset:0;border-radius:${RADIUS}px;box-shadow:inset 3px 3px 2px -1px rgba(255,255,255,.75),inset -2px -2px 3px -1px rgba(255,255,255,.28)}
  /* MATE: velo satinado suave, sin reflejo */
  .satin{inset:0;background:radial-gradient(ellipse at 28% 18%,rgba(255,255,255,.14),rgba(255,255,255,0) 60%)}
  /* cámara: recorte de la funda + isla de cámara del iPhone */
  .cut{left:24px;top:24px;width:196px;height:196px;border-radius:52px;
    background:linear-gradient(145deg,#34343a,#141416 60%,#1c1c20);
    box-shadow:0 0 0 3px rgba(0,0,0,.45),0 0 0 6px rgba(255,255,255,.22),0 8px 14px 4px rgba(0,0,0,.4),inset 0 2px 3px rgba(255,255,255,.18),inset 0 -6px 14px rgba(0,0,0,.6)}
  .lens{width:88px;height:88px;border-radius:50%;
    background:radial-gradient(circle at 36% 30%,rgba(140,160,255,.65) 0,rgba(90,100,200,.0) 24%),radial-gradient(circle,#05060a 0 38%,#14161e 46%,#05060a 60%);
    box-shadow:0 0 0 5px #55565c,0 0 0 8px #1b1b1f,0 0 0 9px rgba(255,255,255,.28),inset 0 0 14px rgba(0,0,0,.9),0 6px 8px rgba(0,0,0,.5)}
  .lens::after{content:"";position:absolute;left:24%;top:20%;width:15px;height:15px;border-radius:50%;background:rgba(255,255,255,.85);filter:blur(1.5px)}
  .flash{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff6d8,#d8c98a 55%,#6b6340);box-shadow:0 0 0 4px #2b2b2f,0 0 0 5px rgba(255,255,255,.2)}
  .mic{width:12px;height:12px;border-radius:50%;background:#050506;box-shadow:inset 0 1px 2px rgba(255,255,255,.18),0 0 0 2px #26262a}
  </style></head><body><div class="stage"><div class="fx"><div class="persp"><div class="scene">
    ${view === "3-4" ? layers : ""}
    ${view === "3-4" ? `<div class="btn" style="right:-8px;top:200px;height:96px"></div><div class="btn" style="left:-8px;top:150px;height:56px"></div><div class="btn" style="left:-8px;top:230px;height:56px"></div>` : ""}
    <div class="case">
      <div class="fill light"></div>
      <div class="fill ${gloss ? "" : "satin"}"></div>
      ${gloss ? `<div class="spec"></div><div class="glare"></div>` : ""}
      <div class="grain"></div>
      <div class="lip"></div>
      <div class="curve"></div>
      ${gloss ? `<div class="glint"></div>` : ""}
      <div class="cut"></div>
      <div class="lens" style="left:44px;top:42px"></div>
      <div class="lens" style="left:44px;top:126px"></div>
      <div class="flash" style="left:158px;top:46px"></div>
      <div class="mic" style="left:168px;top:122px"></div>
    </div>
  </div></div></div></div></body></html>`;
}

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });

let count = 0;
for (const design of designs) {
  if (only.length > 0 && !only.includes(design.slug)) continue;
  const file = resolve(root, "public/fundas/estampas", `${design.slug}.jpg`);
  const edge = await edgeColor(file);
  const patternUrl = `file://${file}`;

  for (const finish of ["brillosa", "mate"]) {
    for (const view of ["frente", "3-4", "detalle"]) {
      const tmp = resolve(tmpdir(), `mood-${design.slug}-${finish}-${view}.html`);
      writeFileSync(tmp, html({ patternUrl, finish, view, edge }));
      await page.goto(`file://${tmp}`);
      await page.waitForLoadState("load");
      const png = await page.screenshot({ omitBackground: true, type: "png" });
      await sharp(png)
        .resize(800, 1000)
        .webp({ quality: 84, alphaQuality: 92 })
        .toFile(resolve(outDir, `${design.slug}-${finish}-${view}.webp`));
      count++;
    }
  }
  console.log(`✔ ${design.slug}`);
}
await browser.close();
console.log(`Listo: ${count} imágenes en public/fundas/disenos/`);
