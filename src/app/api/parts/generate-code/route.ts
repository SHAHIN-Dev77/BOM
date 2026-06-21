import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const lastPart = await prisma.part.findFirst({
      where: { partCode: { startsWith: "P" } },
      orderBy: { partCode: "desc" },
    });
    let nextNum = 1;
    if (lastPart?.partCode) {
      const match = lastPart.partCode.match(/P(\d+)/);
      if (match) nextNum = parseInt(match[1]) + 1;
    }
    const nextCode = `P${nextNum.toString().padStart(4, "0")}`;
    return NextResponse.json({ code: nextCode });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to generate code", details: error.message }, { status: 500 });
  }
}
