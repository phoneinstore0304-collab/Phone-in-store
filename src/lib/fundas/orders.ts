// Helpers para mostrar los pedidos que incluyen fundas de Mood Case.
// OrderItem solo apunta al producto "espejo" del diseño; el tipo y el modelo
// de cada funda viven en mc_order_line. Acá se combinan para mostrarlos.

import { finishLabel } from "@/lib/fundas/types";

type MoodLine = {
  quantity: number;
  unitPrice: { toString(): string } | number;
  finish: "MATE" | "BRILLOSA";
  design: { name: string };
  model: { name: string };
};

type OrderItemLike = {
  price: { toString(): string } | number;
  quantity: number;
  product: { name: string; moodCaseDesign?: unknown | null };
};

export type DisplayItem = { name: string; price: number; quantity: number };

// Los ítems espejo se reemplazan por las líneas de funda (con tipo y modelo);
// el resto de los productos queda igual.
export function buildDisplayItems(items: OrderItemLike[], moodLines: MoodLine[]): DisplayItem[] {
  const regular = items
    .filter((i) => !i.product.moodCaseDesign)
    .map((i) => ({ name: i.product.name, price: Number(i.price), quantity: i.quantity }));
  const fundas = moodLines.map((l) => ({
    name: `${l.design.name} — ${finishLabel[l.finish]} · ${l.model.name}`,
    price: Number(l.unitPrice),
    quantity: l.quantity,
  }));
  return [...fundas, ...regular];
}

// Link de WhatsApp (formato wa.me) con un mensaje armado para coordinar el
// moto envío de un pedido.
export function whatsappLink(number: string, orderNumber: number) {
  const text = `Hola! Quiero coordinar el moto envío de mi pedido #${orderNumber} de Mood Case.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
