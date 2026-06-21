import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ itemCode: string }> }
) {
  try {
    const { itemCode } = await params;
    const rm = await prisma.rawMaterialMaster.findUnique({
      where: { itemCode: itemCode.toString() },
    });
    if (!rm) return NextResponse.json({ error: "Material not found" }, { status: 404 });
    return NextResponse.json(rm);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch material" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ itemCode: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { itemCode } = await params;
    const body = await req.json();
    const { name, uom, rate } = body;

    const updated = await prisma.rawMaterialMaster.update({
      where: { itemCode: itemCode.toString() },
      data: {
        ...(name !== undefined && { name }),
        ...(uom  !== undefined && { uom }),
        ...(rate !== undefined && { rate: parseFloat(String(rate)) || 0 }),
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("RM PATCH error:", error);
    return NextResponse.json({ error: "Failed to update material" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ itemCode: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { itemCode } = await params;
    await prisma.rawMaterialMaster.delete({
      where: { itemCode: itemCode.toString() },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete material" }, { status: 500 });
  }
}
