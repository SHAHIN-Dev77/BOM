const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    const users = await prisma.$queryRawUnsafe(`SELECT id, name, hrmsId, role, allowedSeries, createdAt FROM User ORDER BY name ASC`);
    console.log(users);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

test();
