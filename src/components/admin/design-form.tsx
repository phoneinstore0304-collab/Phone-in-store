"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ImagePicker } from "@/components/admin/product-form";
import type { DesignFormState } from "@/app/admin/fundas/actions";

type DesignDefaults = {
  name: string;
  slug: string;
  description: string;
  imagesBrillosa: string[];
  imagesMate: string[];
  active: boolean;
};

// Formulario de diseño de Mood Case. Cada diseño lleva fotos de la funda
// BRILLOSA y del acabado MATE (en la ficha se cambian al elegir el tipo).
// El precio no se carga acá: es único para todas las fundas (fundasConfig.price).
export function DesignForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: DesignFormState, formData: FormData) => Promise<DesignFormState>;
  defaults?: DesignDefaults;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [uploadingA, setUploadingA] = useState(false);
  const [uploadingB, setUploadingB] = useState(false);
  const uploading = uploadingA || uploadingB;

  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-5 rounded-xl border border-zinc-200 bg-white p-5">
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Nombre del diseño</Label>
        <Input id="name" name="name" defaultValue={defaults?.name} placeholder="Funda Lunares Chocolate" required />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slug">Dirección (slug)</Label>
        <Input id="slug" name="slug" defaultValue={defaults?.slug} placeholder="se completa sola con el nombre" />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Descripción</Label>
        <textarea
          id="description"
          name="description"
          defaultValue={defaults?.description}
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Fotos — funda BRILLOSA (la primera es la principal)</Label>
        <ImagePicker
          existingImages={defaults?.imagesBrillosa ?? []}
          folder="products"
          keepName="keepBrillosa"
          newName="newBrillosa"
          inputId="img-brillosa"
          onUploadingChange={setUploadingA}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Fotos — acabado MATE (si no hay, se usan las de brillosa)</Label>
        <ImagePicker
          existingImages={defaults?.imagesMate ?? []}
          folder="products"
          keepName="keepMate"
          newName="newMate"
          inputId="img-mate"
          onUploadingChange={setUploadingB}
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={defaults?.active ?? true} className="size-4" />
        Visible en la tienda (desmarcalo para ocultarlo sin borrarlo)
      </label>

      <div>
        <Button type="submit" disabled={pending || uploading}>
          {uploading ? "Subiendo fotos..." : pending ? "Guardando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
