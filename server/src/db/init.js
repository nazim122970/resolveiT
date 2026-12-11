import { initDb, db } from './database.js';
initDb();
console.log('ResolveIT database initialized.');
db.close();
