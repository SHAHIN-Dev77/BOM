import { prisma } from "@/lib/prisma";
import EditSFGClient from "./EditSFGClient";
import { notFound } from "next/navigation";

export default async function EditSFGPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const sfg = await prisma.sfg.findUnique({
    where: { id },
    include: {
      items: true
    }
  });

  if (!sfg) {
    notFound();
  }

  return <EditSFGClient sfg={sfg} />;
}
