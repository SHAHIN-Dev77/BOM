import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const boms = await prisma.bomMaster.findMany({
      where: { category: { in: ["STRUCTURAL", "DOOR_PROFILE", "TOP_PANEL", "COOLING", "ELECTRICAL", "OTHERS"] } }
    });

    const updates = [];
    for (const bom of boms) {
      const series = bom.series || "N/A";
      const version = bom.version || "0101";
      let cleanModelName = bom.modelName.split(" | ").pop()?.split(" v")[0] || bom.modelName;
      
      // Special check to avoid "DOOR_PROFILE" as name
      if (cleanModelName === "DOOR_PROFILE") cleanModelName = bom.doorProfile || "N/A";
      if (cleanModelName === "TOP_PANEL") cleanModelName = bom.topPanel || "N/A";

      let finalModelName = "";
      if (bom.category === "DOOR_PROFILE") {
        finalModelName = `${series} | ${bom.doorProfile || "N/A"} | ${version}`;
      } else if (bom.category === "TOP_PANEL") {
        finalModelName = `${series} | ${bom.topPanel || "N/A"} | ${version}`;
      } else {
        finalModelName = `${series} | ${cleanModelName} | ${version}`;
      }

      await prisma.bomMaster.update({
        where: { id: bom.id },
        data: { modelName: finalModelName }
      });
      updates.push({ id: bom.id, old: bom.modelName, new: finalModelName });
    }
    return NextResponse.json({ success: true, count: updates.length, updates });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
