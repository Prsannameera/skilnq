import fs from 'node:fs/promises';
import { pool } from './db.js';

const sql = await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8');
const statements = sql.split(';').map(part => part.trim()).filter(Boolean);
for (const statement of statements) await pool.query(statement);
console.log(`Applied ${statements.length} database statements.`);
await pool.end();
