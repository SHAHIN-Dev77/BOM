import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session || (session.user as any)?.role !== "SUPERUSER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { codes } = await req.json();

    if (!Array.isArray(codes) || codes.length === 0) {
      return NextResponse.json({ error: "Invalid SFG Codes" }, { status: 400 });
    }

    await prisma.sfg.deleteMany({
      where: {
        sfgCode: { in: codes }
      }
    });

    return NextResponse.json({ success: true, count: codes.length });
  } catch (error) {
    console.error("Batch delete error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
