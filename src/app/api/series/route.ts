import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

// GET all series
export async function GET() {
  try {
    const series = await prisma.seriesMaster.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json(series);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch series" }, { status: 500 });
  }
}

// POST create a new series
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if ((session?.user as any)?.role !== "SUPERUSER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name } = await req.json();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

    const series = await prisma.seriesMaster.upsert({
      where: { name },
      update: {},
      create: { name },
    });

    return NextResponse.json(series, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create series" }, { status: 500 });
  }
}

// DELETE a series
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    if ((session?.user as any)?.role !== "SUPERUSER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name } = await req.json();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

    await prisma.seriesMaster.delete({
      where: { name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete series" }, { status: 500 });
  }
}
