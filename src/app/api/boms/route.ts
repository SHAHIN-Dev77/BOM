import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

// GET all BOM Masters
export async function GET() {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessionUser = session.user as any;
    let whereClause: any = {};

    if (sessionUser.role !== "SUPERUSER") {
      const allowed = (sessionUser.allowedSeries || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      
      if (!allowed.includes("*")) {
        whereClause = {
          OR: [
            { series: { in: allowed } },
            ...allowed.map((s: string) => ({ series: { contains: s } })),
            { updatedById: sessionUser.id }
          ]
        };
      }
    }

    const boms = await prisma.bomMaster.findMany({
      where: whereClause,
      include: {
        parts: {
          include: {
            rawMaterials: true,
            addedBy: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(boms);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch BOMs" }, { status: 500 });
  }
}

// POST create or find BOM Master
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { modelName, version, doorProfile, category = "MASTER" } = body;

    if (!modelName || !version || !doorProfile) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Ensure series exists in SeriesMaster
    if (body.series) {
      await prisma.seriesMaster.upsert({
        where: { name: body.series },
        update: {},
        create: { name: body.series },
      });
    }

    const bom = await prisma.bomMaster.upsert({
      where: { master_identity: { modelName, version, doorProfile: doorProfile || "", series: body.series || "", topPanel: body.topPanel || "", category } },
      update: {},
      create: { modelName, version, doorProfile: doorProfile || "", series: body.series || "", topPanel: body.topPanel || "", category },
    });

    return NextResponse.json(bom, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to create BOM" }, { status: 500 });
  }
}
