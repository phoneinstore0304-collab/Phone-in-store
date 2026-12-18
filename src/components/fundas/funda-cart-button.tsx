"use client";

import { ShoppingBag } from "lucide-react";
import { useCartStore, cartCount } from "@/lib/store/cart-store";

// Botón de carrito del header de Mood Case. Mismo contador y misma acción
// que CartLink del storefront (cuenta lo del carrito compartido y abre el
// CartDrawer), solo que con la estética de la marca.
export function FundaCartButton() {
  const count = useCartStore((state) => cartCount(state.items));
  const openCart = useCartStore((state) => state.openCart);

  return (
    <button type="button" onClick={openCart} aria-label="Ver carrito" className="mood-cart">
      <ShoppingBag className="size-4" aria-hidden />
      <span>Carrito</span>
      {count > 0 && (
        // key={count}: vuelve a montar el globito y repite el "pop" en cada cambio.
        <span key={count} className="mood-cart-count">
          {count}
        </span>
      )}
    </button>
  );
}
