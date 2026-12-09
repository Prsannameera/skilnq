import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { createServer as createMailServer } from 'node:net';
import { pool } from './db.js';

if (process.env.NODE_ENV === 'production' || !['127.0.0.1', 'localhost'].includes(process.env.DB_HOST || '')) throw new Error('Reset test requires a local, non-production database.');

let delivered = '';
const mailServer = createMailServer(socket => {
  socket.setEncoding('utf8');
  socket.write('220 local test mail server\r\n');
  let buffer = '';
  let readingData = false;
  socket.on('data', chunk => {
    buffer += chunk;
    while (buffer.includes('\r\n')) {
      const end = buffer.indexOf('\r\n');
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (readingData) {
        if (line === '.') { readingData = false; socket.write('250 Accepted\r\n'); }
        else delivered += `${line}\n`;
      } else if (/^EHLO /i.test(line)) socket.write('250-localhost\r\n250 8BITMIME\r\n');
      else if (/^HELO /i.test(line)) socket.write('250 localhost\r\n');
      else if (/^MAIL FROM:|^RCPT TO:/i.test(line)) socket.write('250 OK\r\n');
      else if (/^DATA$/i.test(line)) { readingData = true; socket.write('354 Start mail input\r\n'); }
      else if (/^QUIT$/i.test(line)) { socket.write('221 Bye\r\n'); socket.end(); }
      else socket.write('250 OK\r\n');
    }
  });
});
await new Promise<void>(resolve => mailServer.listen(0, '127.0.0.1', resolve));
const address = mailServer.address();
if (!address || typeof address === 'string') throw new Error('Could not start test mail server.');
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = String(address.port);
process.env.SMTP_SECURE = 'false';
process.env.SMTP_FROM = 'test@skilnq.invalid';
delete process.env.SMTP_USER;
const { server } = await import('./index.js');
if (!server.listening) await new Promise<void>(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${process.env.API_PORT || 3001}/api`;
const email = `reset-test-${randomBytes(5).toString('hex')}@example.invalid`;
const oldPassword = randomBytes(20).toString('hex');
const newPassword = randomBytes(20).toString('hex');
async function request(path: string, body: unknown, cookie?: string) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  return { status: response.status, data: await response.json() as { error?: string; message?: string }, cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}
try {
  const register = await request('/auth/register', { fullName: 'Reset Test', email, phone: '+919876543210', password: oldPassword });
  if (register.status !== 201) throw new Error(`Registration failed: ${register.data.error}`);
  const forgot = await request('/auth/forgot-password', { email });
  if (forgot.status !== 200) throw new Error(`Reset request failed: ${forgot.data.error}`);
  const token = delivered.replace(/=\n/g, '').replace(/=3D/gi, '=').match(/reset-password\?token=([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error(`A reset link was not delivered by email (captured ${delivered.length} chars; content type: ${delivered.match(/Content-Type: ([^\n]+)/i)?.[1] || 'unknown'}; has reset path: ${delivered.includes('reset-password')}).`);
  const reset = await request('/auth/reset-password', { token, password: newPassword });
  if (reset.status !== 200) throw new Error(`Password reset failed: ${reset.data.error}`);
  const replay = await request('/auth/reset-password', { token, password: oldPassword });
  if (replay.status !== 400) throw new Error('Reset token was reusable.');
  const oldLogin = await request('/auth/login', { email, password: oldPassword });
  if (oldLogin.status !== 401) throw new Error('Old password was still accepted.');
  const newLogin = await request('/auth/login', { email, password: newPassword });
  if (newLogin.status !== 200) throw new Error('New password was rejected.');
  const oldSession = await fetch(`${base}/auth/me`, { headers: { Cookie: register.cookie } });
  if (oldSession.status !== 401) throw new Error('Old session was not revoked.');
  console.log('PASS: email reset link, one-time token, new password login and session revocation.');
} finally {
  await pool.execute('DELETE FROM users WHERE email=?', [email]);
  await pool.end();
  await new Promise<void>(resolve => server.close(() => resolve()));
  await new Promise<void>(resolve => mailServer.close(() => resolve()));
}
