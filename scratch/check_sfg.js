const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const searchTerm = "126L-Cabinet_liner";
  const sfgs = await prisma.sfg.findMany({
    where: {
      OR: [
        { sfgCode: { contains: searchTerm } },
        { recipeName: { contains: searchTerm } }
      ]
    },
    include: { items: true }
  });

  console.log(JSON.stringify(sfgs, null, 2));
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
