import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';

const required = ['DB_HOST', 'DB_USER', 'DB_NAME'] as const;
for (const key of required) if (!process.env[key]) throw new Error(`${key} is required. See .env.example.`);

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  timezone: 'Z',
  dateStrings: true,
  decimalNumbers: true,
  ...(process.env.DB_SSL_CA ? { ssl: { ca: readFileSync(process.env.DB_SSL_CA, 'utf8'), rejectUnauthorized: true } } : {}),
});
