import { prisma } from "@/lib/prisma";
import EditPartClient from "./EditPartClient";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function EditPartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const part = await prisma.part.findUnique({
    where: { id },
    include: {
      rawMaterials: { orderBy: { createdAt: "asc" } },
    }
  });
  
  console.log(`DEBUG: Editing part ${id}, partCode:`, part?.partCode);

  if (!part) {
    notFound();
  }

  return <EditPartClient initialPart={part} />;
}
