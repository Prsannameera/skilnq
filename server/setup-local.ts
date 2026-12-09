import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const rootPassword = await new Promise<string>(resolve => {
  process.stdout.write('Enter the local MySQL root password (input is hidden): ');
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.resume();
  let value = '';
  process.stdin.on('data', chunk => {
    for (const character of String(chunk)) {
      if (character === '\r' || character === '\n') {
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        resolve(value);
        return;
      }
      value += character;
    }
  });
});

const conn = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'root', password: rootPassword });
try {
  const [existingDb] = await conn.execute<mysql.RowDataPacket[]>("SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='skilnq'");
  if (existingDb.length) {
    const [tables] = await conn.execute<mysql.RowDataPacket[]>("SELECT COUNT(*) AS count FROM information_schema.TABLES WHERE TABLE_SCHEMA='skilnq'");
    if (tables[0].count) throw new Error('The skilnq database already has tables. Existing data was left untouched.');
  }
  const [users] = await conn.execute<mysql.RowDataPacket[]>("SELECT User FROM mysql.user WHERE User='skilnq_app' AND Host='127.0.0.1'");
  if (users.length) throw new Error('The skilnq_app account already exists. Its password was not changed.');
  const appPassword = randomBytes(32).toString('hex');
  const adminPassword = randomBytes(24).toString('hex');
  await conn.query('CREATE DATABASE IF NOT EXISTS skilnq CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  await conn.query(`CREATE USER 'skilnq_app'@'127.0.0.1' IDENTIFIED BY ${conn.escape(appPassword)}`);
  await conn.query("GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON skilnq.* TO 'skilnq_app'@'127.0.0.1'");
  await writeFile('.env', `DB_HOST=127.0.0.1\nDB_PORT=3306\nDB_USER=skilnq_app\nDB_PASSWORD=${appPassword}\nDB_NAME=skilnq\nAPI_PORT=3001\nAPP_ORIGIN=http://localhost:5174\nNODE_ENV=development\nADMIN_NAME=SkilnQ Administrator\nADMIN_EMAIL=admin@skilnq.local\nADMIN_PASSWORD=${adminPassword}\n`, { flag: 'wx', mode: 0o600 });
  console.log('Created an empty skilnq database, a dedicated application user, and a local .env file. No root password was saved.');
} finally { await conn.end(); }
