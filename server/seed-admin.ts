import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME?.trim() || 'SkilnQ Administrator';
if (!email || !password || password.length < 12) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in the environment.');
const hash = await bcrypt.hash(password, 12);
const [existing] = await pool.execute<import('mysql2/promise').RowDataPacket[]>('SELECT id,role FROM users WHERE email=?',[email]);
if (existing[0] && existing[0].role !== 'super_admin') throw new Error('That email already belongs to a non-admin account. Choose another admin email.');
if (existing[0]) await pool.execute('UPDATE users SET full_name=?,password_hash=?,is_active=TRUE WHERE id=?',[name,hash,existing[0].id]);
else await pool.execute("INSERT INTO users (full_name,email,password_hash,role) VALUES (?,?,?,'super_admin')",[name,email,hash]);
console.log(`Super admin ready: ${email}`);
await pool.end();
