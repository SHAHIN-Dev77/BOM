import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import BomVaultEditClient from "./BomVaultEditClient";

export const dynamic = "force-dynamic";

export default async function BomVaultEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  return <BomVaultEditClient bom={bom as any} />;
}
