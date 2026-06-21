import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const recipeName = searchParams.get("recipeName");
    const category = searchParams.get("category");
    const series = searchParams.get("series");

    if (!recipeName || !category) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    // Find all SFGs with same name and category
    const existingSfgs = await prisma.sfg.findMany({
      where: {
        recipeName,
        category,
        series: series || null
      },
      select: { version: true }
    });

    // Extract numbers from versions starting with the category (e.g., PP01, PP02)
    const numbers = existingSfgs
      .map(s => {
        if (!s.version || !s.version.startsWith(category)) return 0;
        const numPart = s.version.substring(category.length);
        return parseInt(numPart) || 0;
      })
      .filter(n => n > 0);

    const nextNum = numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
    const nextVersion = `${category}${nextNum.toString().padStart(2, "0")}`;

    return NextResponse.json({ version: nextVersion });
  } catch (error) {
    return NextResponse.json({ error: "Failed to calculate next version" }, { status: 500 });
  }
}
