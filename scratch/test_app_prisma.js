const path = require('path');

require('ts-node').register({
  compilerOptions: {
    module: 'commonjs'
  }
});

async function run() {
  const { prisma } = require('./src/lib/prisma.ts');
  try {
    const users = await prisma.$queryRawUnsafe(`SELECT id, name, hrmsId, role, allowedSeries, createdAt FROM User ORDER BY name ASC`);
    console.log(users);
  } catch (err) {
    console.error('App Error:', err);
  }
}

run();
