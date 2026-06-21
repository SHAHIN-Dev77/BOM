import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    console.log("Generating SFG code...");
    const sfgs = await prisma.sfg.findMany({
      select: { sfgCode: true }
    });

    let maxNum = 10000;
    for (const s of sfgs) {
      if (s.sfgCode && s.sfgCode.startsWith("R")) {
        const numPart = s.sfgCode.substring(1);
        const num = parseInt(numPart, 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }

    const nextCode = `R${maxNum + 1}`;
    console.log("Generated code:", nextCode);
    return NextResponse.json({ code: nextCode });
  } catch (error: any) {
    console.error("SFG Code Generator Error:", error.message || error);
    return NextResponse.json({ error: "Failed to generate code", details: error.message }, { status: 500 });
  }
}
