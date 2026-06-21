import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import EditIntermediateClient from "./EditIntermediateClient";

export const dynamic = "force-dynamic";

export default async function EditIntermediatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const bom = await prisma.bomMaster.findUnique({
    where: { id },
    include: {
      parts: {
        include: { rawMaterials: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!bom || bom.category === "FULL" || bom.category === "MASTER") {
    notFound();
  }

  return <EditIntermediateClient bom={bom as any} />;
}
