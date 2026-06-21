import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") || "";
  const sfgCode = searchParams.get("sfgCode");
  const series = searchParams.get("series");

  try {
    const seriesFilter = series ? { series: { in: series.split(",") } } : {};

    const parts = await prisma.part.findMany({
      where: {
        AND: [
          // Only return library template parts, not BOM-specific clones
          { bomMasterId: null },
          seriesFilter,
          sfgCode ? { sfgCode } : {
            OR: [
              { partName: { contains: query, mode: 'insensitive' } },
              { declaredHead: { contains: query, mode: 'insensitive' } },
              { segmentName: { contains: query, mode: 'insensitive' } },
              { sfgCode: { contains: query, mode: 'insensitive' } },
            ],
          },
        ],
      },
      include: {
        rawMaterials: true,
        bomMaster: { select: { id: true, category: true, modelName: true, version: true } },
        addedBy: true,
        sfg: true,
      } as any,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    // Enhance with counts
    const enhancedParts = await Promise.all(parts.map(async (p) => {
      if (!p.sfgCode) return { ...p, usageCount: 0 };
      const count = await prisma.part.count({
        where: { sfgCode: p.sfgCode, ...seriesFilter }
      });
      return { ...p, usageCount: count };
    }));

    return NextResponse.json(enhancedParts);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to search parts" }, { status: 500 });
  }
}
