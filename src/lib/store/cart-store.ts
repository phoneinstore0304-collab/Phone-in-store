import { create } from "zustand";
import { persist } from "zustand/middleware";

// Variante elegida de una funda de Mood Case: el mismo diseño con distinto
// tipo/modelo son líneas distintas del carrito. Los demás productos no lo usan.
export type CartVariant = {
  finish: "MATE" | "BRILLOSA";
  modelId: string;
  // Texto para mostrar, ej: "Brillosa · iPhone 16".
  label: string;
};

export type CartItem = {
  productId: string;
  variant?: CartVariant;
  slug: string;
  name: string;
  price: number;
  image: string | undefined;
  // Los productos Apple usados son unidades únicas: maxQuantity siempre 1.
  // Los sellados de terceros tienen stock real: maxQuantity = product.quantity.
  maxQuantity: number;
  quantity: number;
};

// Identifica una línea del carrito. Para los productos de siempre es el
// productId (sin cambios); para fundas suma tipo + modelo.
export function lineKey(item: { productId: string; variant?: CartVariant }) {
  return item.variant
    ? `${item.productId}|${item.variant.finish}|${item.variant.modelId}`
    : item.productId;
}

type CartState = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">) => void;
  // `key` es lineKey(item) (== productId para los productos sin variante).
  removeItem: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  // Estado del carrito lateral (drawer, ver CartDrawer). Vive acá mismo por
  // simplicidad, pero no se persiste (partialize abajo) — no tendría
  // sentido que el drawer quede "abierto" guardado entre recargas.
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const items = get().items;
        const key = lineKey(item);
        const existing = items.find((i) => lineKey(i) === key);

        if (existing) {
          set({
            items: items.map((i) =>
              lineKey(i) === key
                ? { ...i, quantity: Math.min(i.quantity + 1, i.maxQuantity) }
                : i,
            ),
          });
          return;
        }

        set({ items: [...items, { ...item, quantity: 1 }] });
      },
      removeItem: (key) =>
        set({ items: get().items.filter((i) => lineKey(i) !== key) }),
      setQuantity: (key, quantity) =>
        set({
          items: get().items.map((i) =>
            lineKey(i) === key
              ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxQuantity)) }
              : i,
          ),
        }),
      clear: () => set({ items: [] }),
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
    }),
    {
      name: "iphone-in-store-cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function cartTotal(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function cartCount(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
