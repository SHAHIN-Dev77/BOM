import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";

async function run() {
  const hashedPassword = await bcrypt.hash("admin123", 10);
  await prisma.user.update({
    where: { hrmsId: "42369" },
    data: { password: hashedPassword }
  });
  console.log("Password reset successfully for HRMS ID: 42369");
}

run().catch(console.error).finally(() => prisma.$disconnect());
