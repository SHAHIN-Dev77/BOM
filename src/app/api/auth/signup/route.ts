import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    console.log("Signup Request Body:", body);
    const { name, hrmsId, password } = body;

    if (!hrmsId || !password) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { hrmsId } });
    if (existingUser) {
      return NextResponse.json({ error: "User already exists" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const userCount = await prisma.user.count();
    const role = userCount === 0 ? "SUPERUSER" : "USER";

    const user = await prisma.user.create({
      data: {
        name,
        hrmsId,
        password: hashedPassword,
        role,
      },
    });

    return NextResponse.json({ success: true, user: { hrmsId: user.hrmsId, role: user.role } });
  } catch (err) {
    console.error("SIGNUP_ERROR:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
