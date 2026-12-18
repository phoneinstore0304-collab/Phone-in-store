// Carga en la base los diseños de scripts/fundas/disenos.json con sus
// mockups (public/fundas/disenos/). Es idempotente: si el slug ya existe lo
// saltea, así se puede correr de nuevo al agregar diseños nuevos.
//
// Usa la base de DATABASE_URL, o sea la REAL si se corre con el .env:
//   npx tsx --env-file=.env scripts/fundas/cargar-disenos.ts
// Para probar en una base local:
//   DATABASE_URL=postgresql://... npx tsx scripts/fundas/cargar-disenos.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { prisma } from "@/lib/prisma";
import { createDesign } from "@/lib/fundas/designs";

const designs: { slug: string; name: string }[] = JSON.parse(
  readFileSync(resolve(process.cwd(), "scripts/fundas/disenos.json"), "utf8"),
);

const views = ["frente", "3-4", "detalle"];
const images = (slug: string, finish: "brillosa" | "mate") =>
  views.map((view) => `/fundas/disenos/${slug}-${finish}-${view}.webp`);

async function main() {
  let created = 0;
  for (const design of designs) {
    const exists = await prisma.moodCaseDesign.findUnique({ where: { slug: design.slug } });
    if (exists) {
      console.log(`= ${design.slug} (ya existe)`);
      continue;
    }
    await createDesign({
      name: design.name,
      slug: design.slug,
      description: `${design.name}. Funda para iPhone con estampa sublimada, en acabado brillosa o mate. Lista en hasta 48 hs.`,
      imagesBrillosa: images(design.slug, "brillosa"),
      imagesMate: images(design.slug, "mate"),
      active: true,
    });
    created++;
    console.log(`+ ${design.slug}`);
  }
  console.log(`Listo: ${created} diseños creados, ${await prisma.moodCaseDesign.count()} en total.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
