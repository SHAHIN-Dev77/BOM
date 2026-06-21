const { PrismaClient } = require("./src/generated/prisma/client");
const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
const Database = require("better-sqlite3");
const path = require("path");

async function test() {
  const dbPath = path.join(process.cwd(), "prisma", "dev.db");
  const absoluteDbUrl = `file:${dbPath}`;
  
  console.log("DB Path:", dbPath);
  
  try {
    const adapter = new PrismaBetterSqlite3({ url: absoluteDbUrl });
    const prisma = new PrismaClient({ adapter });
    
    console.log("Testing connection...");
    const count = await prisma.user.count();
    console.log("Current User Count:", count);
    
    console.log("Database connection successful!");
    process.exit(0);
  } catch (err) {
    console.error("DIAGNOSTIC_FAILURE:", err);
    process.exit(1);
  }
}

test();
