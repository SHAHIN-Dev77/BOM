import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');
const db = new Database(dbPath);

try {
  const user = db.prepare("SELECT * FROM User WHERE hrmsId = '34410'").get();
  console.log("Joynal in SQLite:", user);
  
  const allUsers = db.prepare("SELECT id, hrmsId FROM User").all();
  console.log("All IDs in SQLite:", allUsers);
} catch (e) {
  console.error(e);
} finally {
  db.close();
}
