// Genera las fotos del catálogo de Mood Case a partir de las estampas planas
// (public/fundas/estampas/<slug>.jpg), con el mismo modelo 3D del probador.
//
// Por cada diseño crea, en public/fundas/disenos/, 6 imágenes WebP con fondo
// transparente: {slug}-{brillosa|mate}-{frente|3-4|detalle}.webp
//
// Uso (desde la raíz del proyecto):
//   node scripts/fundas/render-mockups.mjs              # todos los diseños
//   node scripts/fundas/render-mockups.mjs vichy-rosa   # solo uno
//
// Agregar un diseño nuevo: copiar su estampa a public/fundas/estampas/<slug>.jpg,
// sumarlo a scripts/fundas/disenos.json y correr el comando. Usa el Chrome
// instalado en la compu (playwright-core), esbuild y sharp.

import { build } from "esbuild";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const designs = JSON.parse(readFileSync(resolve(root, "scripts/fundas/disenos.json"), "utf8"));
const only = process.argv.slice(2);
const outDir = resolve(root, process.env.SALIDA ?? "public/fundas/disenos");
mkdirSync(outDir, { recursive: true });

// Las fotos muestran un iPhone 17 Pro plata.
const MODELO = "17-pro";
const COLOR = "#f5f5f5";

const js = await build({
  entryPoints: [resolve(root, "scripts/fundas/mockups-escena.ts")],
  bundle: true,
  write: false,
  format: "iife",
  tsconfig: resolve(root, "tsconfig.json"),
});

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 2 });
page.on("pageerror", (error) => console.error(error.message));
await page.setContent('<body style="margin:0"><div id="escena" style="width:800px;height:1000px"></div></body>');
await page.addScriptTag({ content: js.outputFiles[0].text });
await page.evaluate(([modelo, color]) => window.preparar(modelo, color), [MODELO, COLOR]);

let count = 0;
for (const design of designs) {
  if (only.length > 0 && !only.includes(design.slug)) continue;
  const file = resolve(root, "public/fundas/estampas", `${design.slug}.jpg`);
  const estampa = `data:image/jpeg;base64,${readFileSync(file).toString("base64")}`;

  for (const finish of ["brillosa", "mate"]) {
    for (const view of ["frente", "3-4", "detalle"]) {
      const png = await page.evaluate(
        ([url, acabado, vista]) => window.sacar(url, acabado, vista),
        [estampa, finish.toUpperCase(), view],
      );
      await sharp(Buffer.from(png.split(",")[1], "base64"))
        .resize(800, 1000)
        .webp({ quality: 84, alphaQuality: 92 })
        .toFile(resolve(outDir, `${design.slug}-${finish}-${view}.webp`));
      count++;
    }
  }
  console.log(`✔ ${design.slug}`);
}
await browser.close();
console.log(`Listo: ${count} imágenes en ${outDir}`);
