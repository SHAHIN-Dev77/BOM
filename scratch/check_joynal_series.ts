import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');
const db = new Database(dbPath);

try {
  const user = db.prepare("SELECT name, hrmsId, allowedSeries FROM User WHERE hrmsId = '34410'").get();
  console.log("Joynal current status:", user);
} catch (e) {
  console.error(e);
} finally {
  db.close();
}
