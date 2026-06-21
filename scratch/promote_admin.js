const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany();
  if (users.length > 0) {
    const firstUser = users[0];
    console.log('Promoting user:', firstUser.hrmsId, 'to SUPERUSER');
    await prisma.user.update({
      where: { id: firstUser.id },
      data: { role: 'SUPERUSER' }
    });
    console.log('Done!');
  } else {
    console.log('No users found to promote.');
  }
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
