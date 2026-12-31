// Configuración de la sección de fundas ("Mood Case"): vive dentro del mismo
// sitio (mismo dominio, misma base, mismo carrito) pero con identidad propia.
// Un solo lugar para los textos de marca y las rutas, así no quedan
// repartidos por todos los componentes.
export const fundasConfig = {
  brand: "Mood Case",
  slogan: "Las fundas que buscabas en un solo lugar",
  description:
    "Fundas para iPhone con diseños para todos los moods: lunares, tartán, flores, caritas y más. Elegí tu modelo y retirá en el local.",
  // Precio único de TODAS las fundas sublimadas (ARS). Confirmado por la
  // dueña el 18/12/2026. Un solo lugar: no hardcodearlo en componentes.
  price: 35000,
  // WhatsApp del local (formato internacional, sin + ni espacios) para el
  // botón "Coordinar moto envío" al terminar la compra.
  whatsapp: "5491170967708",
  whatsappLabel: "Coordinar moto envío por WhatsApp",
  // Plazo de las sublimadas (horas): "hasta 48 hs, puede ser antes".
  leadTimeHours: 48,
  // Ruta base de la sección (carpeta src/app/(fundas)/fundas).
  basePath: "/fundas",
  // Categoría INTERNA donde viven los productos "espejo" de los diseños (ver
  // lib/fundas/designs.ts). La tienda principal no la muestra.
  categorySlug: process.env.FUNDAS_CATEGORY_SLUG ?? "mood-case-interno",
} as const;
