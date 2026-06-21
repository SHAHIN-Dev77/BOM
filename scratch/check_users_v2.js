const { prisma } = require('./src/lib/prisma');

async function check() {
  try {
    const users = await prisma.user.findMany({
      select: { hrmsId: true, role: true }
    });
    console.log(JSON.stringify(users, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

check();
