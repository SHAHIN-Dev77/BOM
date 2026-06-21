const db = require('better-sqlite3')('prisma/dev.db');

try {
  // Use single quotes for the string value '*'
  const result = db.prepare("UPDATE User SET allowedSeries = '*' WHERE allowedSeries IS NULL OR allowedSeries = ''").run();
  console.log('Successfully updated', result.changes, 'users to have default "*" access.');
  
  const users = db.prepare('SELECT id, hrmsId, allowedSeries, role FROM User').all();
  console.log('Current User States:', JSON.stringify(users, null, 2));
} catch (error) {
  console.error('Migration failed:', error);
}
