import { DesignForm } from "@/components/admin/design-form";
import { createDesignAction } from "../../actions";

export default function NewDesignPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-zinc-900">Nuevo diseño</h1>
      <DesignForm action={createDesignAction} submitLabel="Crear diseño" />
    </div>
  );
}
