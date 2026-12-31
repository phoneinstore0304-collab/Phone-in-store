"use client";

import { useCallback } from "react";
import {
  Probador,
  type ProbadorDiseno,
  type ProbadorModelo,
  type ProbadorParams,
  type ProbadorSeleccion,
} from "@/components/fundas/probador";
import { finishLabel } from "@/lib/fundas/types";
import { useCartStore } from "@/lib/store/cart-store";

// Conecta el probador con la tienda: agrega al carrito compartido y deja la
// combinación elegida en la URL para poder compartirla.
export function ProbadorTienda({
  disenos,
  modelos,
  inicial,
}: {
  disenos: ProbadorDiseno[];
  modelos: ProbadorModelo[];
  inicial: ProbadorParams;
}) {
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);

  function agregar({ diseno, modelo, finish, disponible }: ProbadorSeleccion) {
    addItem({
      productId: diseno.id,
      slug: diseno.slug,
      name: diseno.name,
      price: diseno.price,
      image: diseno.imagen[finish],
      maxQuantity: disponible,
      variant: { finish, modelId: modelo.id, label: `${finishLabel[finish]} · ${modelo.label}` },
    });
    openCart();
  }

  // replaceState: cambia la URL sin recargar ni llenar el historial.
  const guardarEnUrl = useCallback((params: Required<ProbadorParams>) => {
    const query = new URLSearchParams(params).toString();
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
  }, []);

  return (
    <Probador
      disenos={disenos}
      modelos={modelos}
      inicial={inicial}
      onAgregar={agregar}
      onCambio={guardarEnUrl}
    />
  );
}
