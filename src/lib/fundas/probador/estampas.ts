// Estampas planas de los diseños (public/fundas/estampas/<slug>.jpg): es lo que
// el probador 3D "envuelve" sobre la funda. La lista es la misma que usa el
// generador de mockups; un diseño nuevo aparece en el probador al sumar su
// estampa y su nombre en scripts/fundas/disenos.json.
import disenos from "../../../../scripts/fundas/disenos.json";

export const estampas: { slug: string; name: string }[] = disenos;

export const urlEstampa = (slug: string) => `/fundas/estampas/${slug}.jpg`;
