import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DesignForm } from "@/components/admin/design-form";
import { updateDesignAction } from "../../../actions";

export default async function EditDesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const design = await prisma.moodCaseDesign.findUnique({ where: { id } });
  if (!design) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-zinc-900">Editar: {design.name}</h1>
      <DesignForm
        action={updateDesignAction.bind(null, design.id)}
        defaults={design}
        submitLabel="Guardar cambios"
      />
    </div>
  );
}
