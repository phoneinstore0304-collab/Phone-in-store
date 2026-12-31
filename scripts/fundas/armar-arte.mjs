// Arma las imágenes de la portada con los mockups reales:
//   - public/fundas/disenos/<slug>-recorte.webp: la funda sola, sin márgenes
//     (círculos de modelos y banners).
//   - public/fundas/hero.jpg: cinco fundas sobre el amarillo de la marca.
// Correr después de render-mockups.mjs:  node scripts/fundas/armar-arte.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const dir = resolve(root, "public/fundas/disenos");
const disenos = JSON.parse(readFileSync(resolve(root, "scripts/fundas/disenos.json"), "utf8"));

for (const { slug } of disenos) {
  await sharp(resolve(dir, `${slug}-brillosa-frente.webp`))
    .trim()
    .webp({ quality: 86, alphaQuality: 92 })
    .toFile(resolve(dir, `${slug}-recorte.webp`));
}

// Hero: [diseño, vista, alto, giro, centro x, centro y]. Se dibujan en orden
// (las de atrás primero).
const W = 1122;
const H = 1257;
const piezas = [
  ["vichy-rosa", "brillosa-frente", 640, -14, 215, 520],
  ["tartan-limon", "brillosa-frente", 640, 14, 915, 540],
  ["tartan-rojo-picnic", "brillosa-frente", 640, 9, 360, 880],
  ["tartan-cafe-celeste", "brillosa-frente", 640, -8, 790, 900],
  ["tartan-amarillo-clasico", "brillosa-3-4", 860, 0, 565, 620],
];

const capas = [];
for (const [slug, vista, alto, giro, x, y] of piezas) {
  const recorte = await sharp(resolve(dir, `${slug}-${vista}.webp`)).trim().png().toBuffer();
  const { data, info } = await sharp(recorte)
    .resize({ height: alto })
    .rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true });
  capas.push({
    input: data,
    left: Math.round(x - info.width / 2),
    top: Math.round(y - info.height / 2),
  });
}

await sharp({ create: { width: W, height: H, channels: 3, background: "#fcd24a" } })
  .composite(capas)
  .jpeg({ quality: 88 })
  .toFile(resolve(root, "public/fundas/hero.jpg"));
console.log(`Listo: ${disenos.length} recortes y el hero.`);
