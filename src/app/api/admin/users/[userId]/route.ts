import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const session = await auth();

    if ((session?.user as any)?.role !== "SUPERUSER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { userId } = await params;
    const body = await req.json();
    const { allowedSeries, role } = body;

    const updateData: any = {};
    if (allowedSeries !== undefined) updateData.allowedSeries = allowedSeries;
    if (role !== undefined) updateData.role = role;

    // Update PostgreSQL via Prisma (same DB the session reads from)
    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, name: true, hrmsId: true, role: true, allowedSeries: true },
    });

    return NextResponse.json(user);
  } catch (error: any) {
    console.error("User Update API ERROR:", error);
    if (error?.code === 'P2025') {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ error: error.message || "Failed to update user" }, { status: 500 });
  }
}
