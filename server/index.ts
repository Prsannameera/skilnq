import 'dotenv/config';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import nodemailer from 'nodemailer';
import rateLimit from 'express-rate-limit';
import { Server } from 'socket.io';
import { z } from 'zod';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from './db.js';

type Role = 'student' | 'mentor' | 'counsellor' | 'sales_manager' | 'super_admin';
type User = { id: number; full_name: string; email: string; role: Role; is_active: number };
type ApiRequest = Request & { user?: User };
const app = express();
const server = createServer(app);
const io = new Server(server, { path: '/socket.io', cors: { origin: process.env.APP_ORIGIN || 'http://localhost:5174', credentials: true } });
const port = Number(process.env.API_PORT || 3001);
const cookieName = 'skilnq_session';
const appOrigin = process.env.APP_ORIGIN || 'http://localhost:5174';
const statuses = ['NEW','CONTACTED','INTERESTED','FOLLOW_UP','NOT_REACHABLE','NOT_INTERESTED','PAYMENT_PENDING','ENROLLED','CLOSED'] as const;
const asyncRoute = (handler: (req: ApiRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { Promise.resolve(handler(req as ApiRequest, res)).catch(next); };
const rows = async <T extends RowDataPacket>(sql: string, params: Array<string | number | null> = []) => (await pool.execute<T[]>(sql, params))[0];
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const publicUser = (user: User) => ({ id: user.id, fullName: user.full_name, email: user.email, role: user.role });
const fail = (res: Response, code: number, message: string) => { res.status(code).json({ error: message }); };
const isStaff = (user?: User) => !!user && ['counsellor','sales_manager','super_admin'].includes(user.role);
const isManager = (user?: User) => !!user && ['sales_manager','super_admin'].includes(user.role);
const canAccessLead = (user: User, lead: RowDataPacket | { assigned_to: number | null }) => isManager(user) || Number(lead.assigned_to) === Number(user.id);

app.disable('x-powered-by');
const parseJson = express.json({ limit: '20kb' });
app.use((req, res, next) => {
  if (req.method === 'PUT' && /^\/api\/assignments\/[^/]+\/submission\/?$/i.test(req.path)) return next();
  return parseJson(req, res, next);
});
app.use(cookieParser());
app.use((req, res, next) => {
  if (['POST','PUT','PATCH','DELETE'].includes(req.method) && req.headers.origin && req.headers.origin !== appOrigin) return fail(res, 403, 'Request origin is not allowed.');
  next();
});
const publicLimit = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
const loginLimit = rateLimit({ windowMs: 15 * 60_000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false });

async function sessionUser(token?: string): Promise<User | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const found = await rows<RowDataPacket & User>(
    'SELECT u.id,u.full_name,u.email,u.role,u.is_active FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND u.is_active=TRUE LIMIT 1',
    [hashToken(token)],
  );
  return found[0] || null;
}
async function auth(req: ApiRequest, res: Response, next: NextFunction) {
  try {
    const user = await sessionUser(req.cookies?.[cookieName]);
    if (!user) return fail(res, 401, 'Please sign in.');
    req.user = user;
    next();
  } catch (error) { next(error); }
}
function allow(...roles: Role[]) { return (req: ApiRequest, res: Response, next: NextFunction) => req.user && roles.includes(req.user.role) ? next() : fail(res, 403, 'Access denied.'); }
async function issueSession(res: Response, id: number) {
  const token = randomBytes(32).toString('hex');
  await pool.execute('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))', [hashToken(token),id]);
  res.cookie(cookieName, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 86400_000, path: '/' });
}
function clearSession(res: Response) { res.clearCookie(cookieName, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' }); }

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const googleCallback = '/api/auth/google/callback';
const googleClient = googleClientId && googleClientSecret
  ? new OAuth2Client(googleClientId, googleClientSecret, new URL(googleCallback, appOrigin).href)
  : null;
const googleCookie = 'skilnq_google_flow';
const googleCookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: googleCallback };

app.get('/api/auth/google', loginLimit, asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!googleClient) return res.redirect('/login?google=unavailable');
  const link = req.query.link === '1';
  const session = req.cookies[cookieName];
  const user = link ? await sessionUser(session) : null;
  if (link && (!user || !['student', 'mentor'].includes(user.role))) return res.redirect('/login?google=link');
  const state = randomBytes(32).toString('hex');
  const nonce = randomBytes(32).toString('hex');
  const verifier = randomBytes(32).toString('base64url');
  res.cookie(googleCookie, [state, nonce, verifier, link ? hashToken(session) : 'login'].join('.'), { ...googleCookieOptions, maxAge: 600_000 });
  const url = googleClient.generateAuthUrl({ scope: ['openid', 'email'], state, prompt: 'select_account', code_challenge_method: 'S256' as import('google-auth-library').CodeChallengeMethod, code_challenge: createHash('sha256').update(verifier).digest('base64url') });
  const destination = new URL(url);
  destination.searchParams.set('nonce', nonce);
  return res.redirect(destination.href);
}));

app.get(googleCallback, loginLimit, asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const [state, nonce, verifier, intent] = String(req.cookies[googleCookie] || '').split('.');
  res.clearCookie(googleCookie, googleCookieOptions);
  if (!googleClient || !state || !nonce || !verifier || !intent || req.query.state !== state || typeof req.query.code !== 'string') return res.redirect('/login?google=failed');
  try {
    const { tokens } = await googleClient.getToken({ code: req.query.code, codeVerifier: verifier });
    if (!tokens.id_token) return res.redirect('/login?google=failed');
    const ticket = await googleClient.verifyIdToken({ idToken: tokens.id_token, audience: googleClientId });
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email_verified || !profile.email || (profile as { nonce?: string }).nonce !== nonce) return res.redirect('/login?google=failed');

    if (intent !== 'login') {
      const session = req.cookies[cookieName];
      const user = await sessionUser(session);
      if (!user || hashToken(session) !== intent || !['student', 'mentor'].includes(user.role)) return res.redirect('/login?google=link');
      const dashboard = `/dashboard/${user.role}`;
      if (profile.email.toLowerCase() !== user.email.toLowerCase()) return res.redirect(`${dashboard}?google=email`);
      try {
        await pool.execute('INSERT INTO google_accounts (google_subject,user_id) VALUES (?,?)', [profile.sub, user.id]);
      } catch (error) {
        if ((error as { code?: string }).code !== 'ER_DUP_ENTRY') throw error;
        const existing = await rows('SELECT user_id FROM google_accounts WHERE google_subject=? AND user_id=?', [profile.sub, user.id]);
        if (!existing.length) return res.redirect(`${dashboard}?google=conflict`);
      }
      return res.redirect(`${dashboard}?google=linked`);
    }

    const findLinkedUser = () => rows<RowDataPacket & Pick<User, 'id' | 'role'>>("SELECT u.id,u.role FROM google_accounts g JOIN users u ON u.id=g.user_id WHERE g.google_subject=? AND u.is_active=TRUE AND u.role IN ('student','mentor')", [profile.sub]);
    const [user] = await findLinkedUser();
    if (!user) return res.redirect('/login?google=link');
    await issueSession(res, user.id);
    return res.redirect(`/dashboard/${user.role}`);
  } catch {
    return res.redirect('/login?google=failed');
  }
}));
const loginShape = z.object({ email: z.email().max(255), password: z.string().min(1) });
const registerShape = z.object({ fullName: z.string().trim().min(2).max(160), email: z.email().max(255), phone: z.string().trim().min(7).max(32), password: z.string().min(8).max(128), courseSlug: z.string().max(120).optional() });
const gisClient = new OAuth2Client(googleClientId);
const gisCookie = 'skilnq_google_nonce';
const gisCookieOptions = { ...googleCookieOptions, path: '/api/auth/google/identity' };
const gisDetails = registerShape.pick({ phone: true, courseSlug: true }).extend({ consent: z.literal(true) });
const gisRequest = z.object({
  credential: z.string().min(1).max(12000),
  action: z.enum(['login', 'preview', 'register']),
  details: gisDetails.optional(),
});
const googleIdentityLimit = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

app.get('/api/auth/google/identity', googleIdentityLimit, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!googleClientId) return fail(res, 503, 'Google sign-in is not configured yet.');
  const nonce = randomBytes(32).toString('hex');
  res.cookie(gisCookie, nonce, { ...gisCookieOptions, maxAge: 600_000 });
  res.json({ clientId: googleClientId, nonce });
});

app.post('/api/auth/google/identity', googleIdentityLimit, asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const input = gisRequest.safeParse(req.body);
  const nonce = req.cookies[gisCookie];
  if (!googleClientId || !input.success || typeof nonce !== 'string') return fail(res, 400, 'Start Google sign-in again.');
  const { credential, action, details } = input.data;
  const ticket = await gisClient.verifyIdToken({ idToken: credential, audience: googleClientId }).catch(() => null);
  const profile = ticket?.getPayload();
  if (!profile?.sub || !profile.email_verified || !profile.email || (profile as { nonce?: string }).nonce !== nonce) {
    return fail(res, 401, 'Google could not verify this sign-in. Please try again.');
  }
  if (action === 'login') {
    const [user] = await rows<RowDataPacket & User>(
      "SELECT u.* FROM google_accounts g JOIN users u ON u.id=g.user_id WHERE g.google_subject=? AND u.is_active=TRUE AND u.role IN ('student','mentor')",
      [profile.sub],
    );
    if (!user) return fail(res, 401, 'Google sign-in is unavailable for this account. Sign in with your SkilnQ password and connect Google from your dashboard, or use student registration.');
    await issueSession(res, user.id);
    res.clearCookie(gisCookie, gisCookieOptions);
    return res.json({ user: publicUser(user) });
  }
  const identity = registerShape.pick({ fullName: true, email: true }).safeParse({
    fullName: profile.name,
    email: profile.email.toLowerCase(),
  });
  if (!identity.success) return fail(res, 400, 'Google did not provide the required name and email.');
  const { fullName, email } = identity.data;
  if (action === 'preview') return res.json({ profile: { fullName, email } });
  if (!details) return fail(res, 400, 'Enter your phone number and confirm contact consent.');

  // Keep the existing non-null password column without giving the account a usable password.
  const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute<ResultSetHeader>(
      "INSERT INTO users (full_name,email,phone,interested_course_slug,password_hash,role) VALUES (?,?,?,?,?,'student')",
      [fullName, email, details.phone, details.courseSlug || null, passwordHash],
    );
    await conn.execute('INSERT INTO google_accounts (google_subject,user_id) VALUES (?,?)', [profile.sub, result.insertId]);
    if (email.endsWith('@gmail.com') || profile.hd) {
      await conn.execute("INSERT IGNORE INTO course_enrollments (student_id,course_slug) SELECT ?,course_slug FROM enquiries WHERE email=? AND status='ENROLLED' GROUP BY course_slug", [result.insertId, email]);
    }
    await conn.commit();
    await issueSession(res, result.insertId);
    res.clearCookie(gisCookie, gisCookieOptions);
    return res.status(201).json({ user: { id: result.insertId, fullName, email, role: 'student' } });
  } catch (error) {
    await conn.rollback();
    if ((error as { code?: string }).code === 'ER_DUP_ENTRY') return fail(res, 409, 'Google registration could not be completed. Try signing in or contact SkilnQ support.');
    throw error;
  } finally {
    conn.release();
  }
}));
const resetRequestShape = z.object({ email: z.email().max(255) });
const resetPasswordShape = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(8).max(128) });
const resetLimit = rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });
const resetNotice = 'If an account uses this email, a password reset link will arrive shortly.';
const mailReady = () => !!(process.env.SMTP_HOST && process.env.SMTP_FROM);
async function sendResetEmail(email: string, link: string) {
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST!,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || '' } : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Reset your SkilnQ password',
    text: `Use this link to reset your SkilnQ password. It expires in 30 minutes and works once:\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
  });
}
const enquiryShape = z.object({ fullName: z.string().trim().min(2).max(160), email: z.email().max(255), phone: z.string().trim().regex(/^[+\d][\d\s()-]{6,20}$/), courseSlug: z.string().trim().min(2).max(120), message: z.string().trim().max(3000).optional(), qualification: z.string().trim().max(160).optional(), trainingMode: z.string().trim().max(80).optional(), leadSource: z.string().trim().min(2).max(100), idempotencyKey: z.uuid(), consent: z.literal(true) });
const recordingShape = z.object({ title: z.string().trim().min(2).max(200), courseSlug: z.string().trim().min(2).max(120), youtubeId: z.string().regex(/^[\w-]{11}$/) });

app.get('/api/health', asyncRoute(async (_req, res) => { await pool.query('SELECT 1'); res.json({ status: 'ok' }); }));
app.post('/api/auth/register', loginLimit, asyncRoute(async (req, res) => {
  const parsed = registerShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Please check your account details.');
  const { fullName,email,phone,password,courseSlug } = parsed.data;
  const hash = await bcrypt.hash(password, 12);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute<ResultSetHeader>("INSERT INTO users (full_name,email,phone,interested_course_slug,password_hash,role) VALUES (?,?,?,?,?,'student')", [fullName,email.toLowerCase(),phone,courseSlug || null,hash]);
    await conn.execute("INSERT IGNORE INTO course_enrollments (student_id,course_slug) SELECT ?,course_slug FROM enquiries WHERE email=? AND status='ENROLLED' GROUP BY course_slug", [result.insertId,email.toLowerCase()]);
    await conn.commit();
    await issueSession(res, result.insertId);
    res.status(201).json({ user: { id: result.insertId, fullName, email: email.toLowerCase(), role: 'student' } });
  } catch (error) { await conn.rollback(); if ((error as { code?: string }).code === 'ER_DUP_ENTRY') return fail(res, 409, 'An account already uses this email.'); throw error; }
  finally { conn.release(); }
}));
app.post('/api/auth/login', loginLimit, asyncRoute(async (req, res) => {
  const parsed = loginShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter a valid email and password.');
  const found = await rows<RowDataPacket & User & { password_hash: string }>('SELECT id,full_name,email,role,is_active,password_hash FROM users WHERE email=? LIMIT 1', [parsed.data.email.toLowerCase()]);
  const user = found[0];
  if (!user || !user.is_active || !(await bcrypt.compare(parsed.data.password,user.password_hash))) return fail(res, 401, 'Email or password is incorrect.');
  await issueSession(res, user.id); res.json({ user: publicUser(user) });
}));
app.post('/api/auth/forgot-password', resetLimit, asyncRoute(async (req, res) => {
  const parsed = resetRequestShape.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Enter a valid email address.');
  if (!mailReady()) return fail(res, 503, 'Password reset email is not configured yet. Please contact SkilnQ support.');
  const email = parsed.data.email.toLowerCase();
  const found = await rows<RowDataPacket & User>('SELECT id,full_name,email,role,is_active FROM users WHERE email=? LIMIT 1', [email]);
  const user = found[0];
  if (user?.is_active) {
    const token = randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    await pool.execute('DELETE FROM password_resets WHERE user_id=? OR expires_at<=UTC_TIMESTAMP()', [user.id]);
    await pool.execute('INSERT INTO password_resets (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))', [tokenHash,user.id]);
    try {
      await sendResetEmail(email, `${appOrigin}/reset-password?token=${token}`);
    } catch (error) {
      await pool.execute('DELETE FROM password_resets WHERE token_hash=?', [tokenHash]);
      console.error('Password reset email delivery failed:', error);
      return fail(res, 503, 'Unable to send reset email right now. Please try again shortly.');
    }
  }
  res.json({ message: resetNotice });
}));
app.post('/api/auth/reset-password', resetLimit, asyncRoute(async (req, res) => {
  const parsed = resetPasswordShape.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Use a valid reset link and a password of at least 8 characters.');
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [tokens] = await conn.execute<RowDataPacket[]>('SELECT user_id FROM password_resets WHERE token_hash=? AND expires_at>UTC_TIMESTAMP() FOR UPDATE', [hashToken(parsed.data.token)]);
    if (!tokens.length) { await conn.rollback(); return fail(res, 400, 'This reset link is invalid or expired. Request a new one.'); }
    await conn.execute('UPDATE users SET password_hash=? WHERE id=?', [passwordHash,tokens[0].user_id]);
    await conn.execute('DELETE FROM password_resets WHERE user_id=?', [tokens[0].user_id]);
    await conn.execute('DELETE FROM sessions WHERE user_id=?', [tokens[0].user_id]);
    await conn.commit();
    clearSession(res);
    res.json({ message: 'Password updated. You can now sign in.' });
  } catch (error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}));
app.post('/api/auth/staff/login', loginLimit, asyncRoute(async (req, res) => {
  const parsed = loginShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter a valid email and password.');
  const found = await rows<RowDataPacket & User & { password_hash: string }>('SELECT id,full_name,email,role,is_active,password_hash FROM users WHERE email=? LIMIT 1', [parsed.data.email.toLowerCase()]);
  const user = found[0];
  if (!user || !isStaff(user) || !user.is_active || !(await bcrypt.compare(parsed.data.password,user.password_hash))) return fail(res, 401, 'Email or password is incorrect.');
  await issueSession(res,user.id); res.json({ user: publicUser(user) });
}));
app.get('/api/auth/me', auth, (req: ApiRequest, res) => { res.json({ user: publicUser(req.user!) }); });
app.post('/api/auth/logout', auth, asyncRoute(async (req, res) => {
  await pool.execute('DELETE FROM sessions WHERE token_hash=?', [hashToken(req.cookies[cookieName])]); clearSession(res); res.json({ ok: true });
}));

async function createNotification(conn: PoolConnection, userId: number, enquiryId: number, type: string, title: string, message: string) {
  const [result] = await conn.execute<ResultSetHeader>('INSERT INTO notifications (user_id,enquiry_id,notification_type,title,message) VALUES (?,?,?,?,?)', [userId,enquiryId,type,title,message]);
  return { id: result.insertId, userId, enquiryId, type, title, message, isRead: false, createdAt: new Date().toISOString() };
}
app.post('/api/enquiries', publicLimit, asyncRoute(async (req, res) => {
  const parsed = enquiryShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Please check your enquiry details.');
  const input = parsed.data;
  const phone = input.phone.replace(/[^\d+]/g,'');
  const conn = await pool.getConnection();
  const outgoing: Array<{ id: number; userId: number; enquiryId: number; type: string; title: string; message: string; isRead: boolean; createdAt: string }> = [];
  try {
    await conn.beginTransaction();
    const [existing] = await conn.execute<RowDataPacket[]>('SELECT lead_reference FROM enquiries WHERE idempotency_key=? LIMIT 1', [input.idempotencyKey]);
    if (existing[0]) { await conn.rollback(); return res.json({ leadReference: existing[0].lead_reference, duplicateSubmission: true }); }
    const [setting] = await conn.execute<RowDataPacket[]>('SELECT last_assigned_user_id FROM lead_assignment_settings WHERE id=1 FOR UPDATE');
    const [counsellors] = await conn.execute<RowDataPacket[]>('SELECT id FROM users WHERE role=? AND is_active=TRUE ORDER BY id', ['counsellor']);
    const last = Number(setting[0]?.last_assigned_user_id || 0);
    const assigned = counsellors.find(person => Number(person.id) > last) || counsellors[0];
    if (assigned) await conn.execute('UPDATE lead_assignment_settings SET last_assigned_user_id=? WHERE id=1', [assigned.id]);
    const [duplicates] = await conn.execute<RowDataPacket[]>('SELECT id FROM enquiries WHERE course_slug=? AND (phone=? OR email=?) ORDER BY id DESC LIMIT 1', [input.courseSlug,phone,input.email.toLowerCase()]);
    const [result] = await conn.execute<ResultSetHeader>('INSERT INTO enquiries (idempotency_key,student_name,email,phone,course_slug,qualification,training_mode,message,lead_source,consent_at,assigned_to,potential_duplicate) VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),?,?)', [input.idempotencyKey,input.fullName,input.email.toLowerCase(),phone,input.courseSlug,input.qualification || null,input.trainingMode || null,input.message || null,input.leadSource,assigned?.id || null,duplicates.length ? 1 : 0]);
    const leadReference = `SKQ${String(result.insertId + 1000)}`;
    await conn.execute('UPDATE enquiries SET lead_reference=? WHERE id=?', [leadReference,result.insertId]);
    await conn.execute("INSERT INTO lead_activity (enquiry_id,activity_type,description) VALUES (?,'SUBMITTED',?)", [result.insertId,`Enquiry ${leadReference} received`]);
    if (assigned) await conn.execute("INSERT INTO lead_activity (enquiry_id,performed_by,activity_type,description) VALUES (?,?,'ASSIGNED',?)", [result.insertId,assigned.id,`Assigned to counsellor ${assigned.id}`]);
    const [managers] = await conn.execute<RowDataPacket[]>("SELECT id FROM users WHERE role IN ('sales_manager','super_admin') AND is_active=TRUE");
    const recipients = [...new Set([...(assigned ? [Number(assigned.id)] : []),...managers.map(person => Number(person.id))])];
    for (const userId of recipients) outgoing.push(await createNotification(conn,userId,result.insertId,'NEW_ENQUIRY','New student enquiry',`${input.fullName} · ${input.courseSlug} · ${leadReference}`));
    await conn.commit();
    for (const note of outgoing) { io.to(`user:${note.userId}`).emit('notification_created', note); io.to(`user:${note.userId}`).emit('new_enquiry', { id: result.insertId, leadReference }); }
    res.status(201).json({ leadReference, message: 'Thank you for your interest in SkilnQ! Our training counsellor will contact you shortly.' });
  } catch (error) { await conn.rollback(); if ((error as { code?: string }).code === 'ER_DUP_ENTRY') { const prior = await rows<RowDataPacket>('SELECT lead_reference FROM enquiries WHERE idempotency_key=?', [input.idempotencyKey]); if (prior[0]) return res.json({ leadReference: prior[0].lead_reference, duplicateSubmission: true }); } throw error; }
  finally { conn.release(); }
}));

app.get('/api/recordings', auth, asyncRoute(async (req, res) => {
  const user = req.user!;
  if (!['student','mentor','super_admin'].includes(user.role)) return fail(res, 403, 'Access denied.');
  const sql = user.role === 'student'
    ? 'SELECT r.id,r.title,r.course_slug AS courseSlug,r.youtube_id AS youtubeId,r.created_at AS addedAt,(p.recording_id IS NOT NULL) AS completed FROM recordings r JOIN course_enrollments e ON e.course_slug=r.course_slug AND e.student_id=? AND e.mentor_id=r.mentor_id LEFT JOIN recording_progress p ON p.recording_id=r.id AND p.student_id=? ORDER BY r.created_at DESC'
    : user.role === 'mentor'
      ? 'SELECT id,title,course_slug AS courseSlug,youtube_id AS youtubeId,created_at AS addedAt FROM recordings WHERE mentor_id=? ORDER BY created_at DESC'
      : 'SELECT id,title,course_slug AS courseSlug,youtube_id AS youtubeId,created_at AS addedAt FROM recordings ORDER BY created_at DESC';
  res.json({ recordings: await rows(sql, user.role === 'super_admin' ? [] : user.role === 'student' ? [user.id,user.id] : [user.id]) });
}));
app.put('/api/recordings/:id/progress', auth, allow('student'), asyncRoute(async (req, res) => {
  const parsed = z.object({ completed: z.boolean() }).safeParse(req.body);
  if (!parsed.success || !/^\d+$/.test(String(req.params.id))) return fail(res,400,'Choose a valid recording and progress state.');
  const [available] = await pool.execute<RowDataPacket[]>(`SELECT r.id FROM recordings r JOIN course_enrollments e
    ON e.course_slug=r.course_slug AND e.mentor_id=r.mentor_id AND e.student_id=? WHERE r.id=? LIMIT 1`,[req.user!.id,req.params.id]);
  if (!available[0]) return fail(res,404,'Recording not found in your courses.');
  if (parsed.data.completed) await pool.execute('INSERT INTO recording_progress (student_id,recording_id) VALUES (?,?) ON DUPLICATE KEY UPDATE completed_at=UTC_TIMESTAMP()',[req.user!.id,req.params.id]);
  else await pool.execute('DELETE FROM recording_progress WHERE student_id=? AND recording_id=?',[req.user!.id,req.params.id]);
  res.json({ completed: parsed.data.completed });
}));
app.post('/api/recordings', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const parsed = recordingShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter a title, course and valid YouTube video.');
  const { title,courseSlug,youtubeId } = parsed.data;
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO recordings (mentor_id,course_slug,title,youtube_id) VALUES (?,?,?,?)', [req.user!.id,courseSlug,title,youtubeId]);
  res.status(201).json({ recording: { id: result.insertId,title,courseSlug,youtubeId,addedAt: new Date().toISOString() } });
}));
app.delete('/api/recordings/:id', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const [result] = await pool.execute<ResultSetHeader>('DELETE FROM recordings WHERE id=? AND mentor_id=?', [req.params.id,req.user!.id]);
  if (!result.affectedRows) return fail(res, 404, 'Recording not found.'); res.json({ ok: true });
}));
const assignmentShape = z.object({ title: z.string().trim().min(3).max(200), courseSlug: z.string().trim().min(2).max(120), instructions: z.string().trim().min(10).max(5000), dueAt: z.iso.datetime().nullable() });
const attachmentLimit = 5 * 1024 * 1024;
const submissionShape = z.object({
  answer: z.string().trim().max(5000).optional().default(''),
  attachment: z.object({
    name: z.string().min(1).max(180).regex(/^[^/\\\x00-\x1f\x7f]+$/),
    data: z.string().min(1).max(4 * Math.ceil(attachmentLimit / 3)),
  }).optional(),
});

function validAssignmentFile(name: string, content: Buffer) {
  if (!content.length || content.length > attachmentLimit) return false;
  const extension = name.toLowerCase().split('.').pop();
  if (extension === 'pdf') return content.subarray(0, 5).toString('ascii') === '%PDF-';
  if (extension === 'doc') return content.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1';
  return extension === 'docx'
    && content.subarray(0, 4).toString('hex') === '504b0304'
    && content.includes('[Content_Types].xml')
    && content.includes('word/document.xml');
}
const reviewShape = z.object({ status: z.enum(['NEEDS_REVISION','COMPLETED']), feedback: z.string().trim().min(2).max(3000) });
app.get('/api/assignments', auth, allow('student','mentor'), asyncRoute(async (req, res) => {
  const student = req.user!.role === 'student';
  const assignments = student
    ? await rows(`SELECT a.id,a.title,a.instructions,a.course_slug AS courseSlug,a.due_at AS dueAt,a.created_at AS createdAt,u.full_name AS mentorName,s.answer,s.status,s.feedback,s.submitted_at AS submittedAt,s.id AS submissionId,f.file_name AS attachmentName
      FROM assignments a JOIN course_enrollments e ON e.course_slug=a.course_slug AND e.mentor_id=a.mentor_id AND e.student_id=? JOIN users u ON u.id=a.mentor_id
      LEFT JOIN assignment_submissions s ON s.assignment_id=a.id AND s.student_id=?
      LEFT JOIN assignment_attachments f ON f.submission_id=s.id ORDER BY a.created_at DESC`, [req.user!.id,req.user!.id])
    : await rows(`SELECT a.id,a.title,a.instructions,a.course_slug AS courseSlug,a.due_at AS dueAt,a.created_at AS createdAt,COUNT(DISTINCT e.student_id) AS studentCount,COUNT(DISTINCT s.student_id) AS submittedCount
      FROM assignments a LEFT JOIN course_enrollments e ON e.course_slug=a.course_slug AND e.mentor_id=a.mentor_id
      LEFT JOIN assignment_submissions s ON s.assignment_id=a.id AND s.student_id=e.student_id
      WHERE a.mentor_id=? GROUP BY a.id ORDER BY a.created_at DESC`, [req.user!.id]);
  res.json({ assignments });
}));
app.post('/api/assignments', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const parsed = assignmentShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter a title, instructions and valid due date.');
  const { title,courseSlug,instructions,dueAt } = parsed.data;
  const [assigned] = await rows<RowDataPacket>('SELECT id FROM course_enrollments WHERE mentor_id=? AND course_slug=? LIMIT 1',[req.user!.id,courseSlug]);
  if (!assigned) return fail(res, 403, 'You can add tasks only for courses assigned to you.');
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO assignments (mentor_id,course_slug,title,instructions,due_at) VALUES (?,?,?,?,?)',[req.user!.id,courseSlug,title,instructions,dueAt ? new Date(dueAt).toISOString().slice(0,19).replace('T',' ') : null]);
  res.status(201).json({ id: result.insertId });
}));
app.put('/api/assignments/:id/submission', auth, allow('student'), express.json({ limit: '7mb' }), asyncRoute(async (req, res) => {
  const parsed = submissionShape.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Check your answer and file. Attach a PDF or Word document up to 5 MB.');
  const [assignment] = await rows<RowDataPacket>(`SELECT a.id FROM assignments a JOIN course_enrollments e ON e.course_slug=a.course_slug AND e.mentor_id=a.mentor_id WHERE a.id=? AND e.student_id=? LIMIT 1`,[String(req.params.id),req.user!.id]);
  if (!assignment) return fail(res, 404, 'Assignment not found.');
  const { answer, attachment } = parsed.data;
  const content = attachment ? Buffer.from(attachment.data, 'base64') : null;
  if (attachment && (!content || content.toString('base64') !== attachment.data || !validAssignmentFile(attachment.name, content))) {
    return fail(res, 400, 'Attach a valid PDF or Word document up to 5 MB.');
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [submissions] = await conn.execute<RowDataPacket[]>(
      'SELECT s.id,s.status,f.file_name FROM assignment_submissions s LEFT JOIN assignment_attachments f ON f.submission_id=s.id WHERE s.assignment_id=? AND s.student_id=? FOR UPDATE',
      [assignment.id, req.user!.id],
    );
    const existing = submissions[0];
    if (existing?.status === 'COMPLETED' || (answer.length < 3 && !attachment && !existing?.file_name)) {
      await conn.rollback();
      return existing?.status === 'COMPLETED' ? fail(res, 409, 'This task has already been completed.') : fail(res, 400, 'Enter your work or attach a PDF or Word document.');
    }
    const [result] = await conn.execute<ResultSetHeader>(`INSERT INTO assignment_submissions (assignment_id,student_id,answer,status) VALUES (?, ?, ?, 'SUBMITTED')
      ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id),answer=VALUES(answer),status='SUBMITTED',feedback=NULL,reviewed_at=NULL,submitted_at=CURRENT_TIMESTAMP`,
      [assignment.id, req.user!.id, answer]);
    if (attachment && content) await conn.execute(
      'INSERT INTO assignment_attachments (submission_id,file_name,content) VALUES (?,?,?) ON DUPLICATE KEY UPDATE file_name=VALUES(file_name),content=VALUES(content)',
      [result.insertId, attachment.name, content],
    );
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
  res.json({ ok: true });
}));
app.get('/api/assignments/:id/submissions', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const [assignment] = await rows<RowDataPacket>('SELECT id FROM assignments WHERE id=? AND mentor_id=?',[String(req.params.id),req.user!.id]);
  if (!assignment) return fail(res, 404, 'Assignment not found.');
  const submissions = await rows(`SELECT s.id,s.answer,s.status,s.feedback,s.submitted_at AS submittedAt,u.full_name AS studentName,u.email AS studentEmail,f.file_name AS attachmentName
    FROM assignment_submissions s JOIN users u ON u.id=s.student_id JOIN course_enrollments e ON e.student_id=s.student_id AND e.mentor_id=?
    JOIN assignments a ON a.id=s.assignment_id AND a.course_slug=e.course_slug
    LEFT JOIN assignment_attachments f ON f.submission_id=s.id WHERE a.id=? ORDER BY s.submitted_at DESC`,[req.user!.id,assignment.id]);
  res.json({ submissions });
}));
app.patch('/api/assignments/submissions/:id', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const parsed = reviewShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Choose a review result and enter feedback.');
  const [result] = await pool.execute<ResultSetHeader>(`UPDATE assignment_submissions s JOIN assignments a ON a.id=s.assignment_id
    JOIN course_enrollments e ON e.student_id=s.student_id AND e.course_slug=a.course_slug AND e.mentor_id=a.mentor_id
    SET s.status=?,s.feedback=?,s.reviewed_at=UTC_TIMESTAMP() WHERE s.id=? AND a.mentor_id=?`,[parsed.data.status,parsed.data.feedback,String(req.params.id),req.user!.id]);
  if (!result.affectedRows) return fail(res, 404, 'Submission not found.');
  res.json({ ok: true });
}));
app.get('/api/assignments/submissions/:id/attachment', auth, allow('student','mentor'), asyncRoute(async (req, res) => {
  const user = req.user!;
  const access = user.role === 'student' ? 's.student_id=?' : 'a.mentor_id=?';
  const [file] = await rows<RowDataPacket & { file_name: string; content: Buffer }>(
    `SELECT f.file_name,f.content FROM assignment_attachments f
     JOIN assignment_submissions s ON s.id=f.submission_id
     JOIN assignments a ON a.id=s.assignment_id
     JOIN course_enrollments e ON e.student_id=s.student_id AND e.course_slug=a.course_slug AND e.mentor_id=a.mentor_id
     WHERE s.id=? AND ${access}`,
    [String(req.params.id), user.id],
  );
  if (!file) return fail(res, 404, 'Attachment not found.');
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.attachment(file.file_name).type('application/octet-stream').send(file.content);
}));
const doubtShape = z.object({ courseSlug: z.string().trim().min(2).max(120), question: z.string().trim().min(10).max(5000) });
const answerShape = z.object({ answer: z.string().trim().min(2).max(5000) });
const meetingUrl = z.url().max(1000).refine(value => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password && ['meet.google.com','teams.microsoft.com','zoom.us','webex.com','meet.jit.si'].some(domain => host === domain || host.endsWith(`.${domain}`));
  } catch { return false; }
}, 'Use a secure Google Meet, Teams, Zoom, Webex or Jitsi link.');
const liveSessionShape = z.object({ title: z.string().trim().min(3).max(200), courseSlug: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).optional(), startsAt: z.iso.datetime(), durationMinutes: z.number().int().min(15).max(480), meetingUrl });
app.get('/api/doubts', auth, allow('student','mentor'), asyncRoute(async (req, res) => {
  const doubts = req.user!.role === 'student'
    ? await rows(`SELECT d.id,d.course_slug AS courseSlug,d.question,d.answer,d.status,d.created_at AS createdAt,d.answered_at AS answeredAt,u.full_name AS mentorName
      FROM course_doubts d JOIN users u ON u.id=d.mentor_id WHERE d.student_id=? ORDER BY d.created_at DESC`,[req.user!.id])
    : await rows(`SELECT d.id,d.course_slug AS courseSlug,d.question,d.answer,d.status,d.created_at AS createdAt,d.answered_at AS answeredAt,u.full_name AS studentName
      FROM course_doubts d JOIN users u ON u.id=d.student_id JOIN course_enrollments e ON e.student_id=d.student_id AND e.course_slug=d.course_slug AND e.mentor_id=d.mentor_id
      WHERE d.mentor_id=? ORDER BY d.status ASC,d.created_at DESC`,[req.user!.id]);
  res.json({ doubts });
}));
app.post('/api/doubts', auth, allow('student'), asyncRoute(async (req, res) => {
  const parsed = doubtShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Choose your course and enter your question.');
  const [enrollment] = await rows<RowDataPacket>('SELECT mentor_id FROM course_enrollments WHERE student_id=? AND course_slug=? AND mentor_id IS NOT NULL LIMIT 1',[req.user!.id,parsed.data.courseSlug]);
  if (!enrollment) return fail(res, 403, 'A mentor must be assigned to this course before you can ask a doubt.');
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO course_doubts (student_id,mentor_id,course_slug,question) VALUES (?,?,?,?)',[req.user!.id,enrollment.mentor_id,parsed.data.courseSlug,parsed.data.question]);
  res.status(201).json({ id: result.insertId });
}));
app.patch('/api/doubts/:id/answer', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const parsed = answerShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter an answer for the student.');
  const [result] = await pool.execute<ResultSetHeader>(`UPDATE course_doubts d JOIN course_enrollments e ON e.student_id=d.student_id AND e.course_slug=d.course_slug AND e.mentor_id=d.mentor_id
    SET d.answer=?,d.status='ANSWERED',d.answered_at=UTC_TIMESTAMP() WHERE d.id=? AND d.mentor_id=?`,[parsed.data.answer,String(req.params.id),req.user!.id]);
  if (!result.affectedRows) return fail(res, 404, 'Doubt not found.');
  res.json({ ok: true });
}));
app.get('/api/live-sessions', auth, allow('student','mentor'), asyncRoute(async (req, res) => {
  const sessions = req.user!.role === 'student'
    ? await rows(`SELECT l.id,l.title,l.description,l.course_slug AS courseSlug,l.starts_at AS startsAt,l.duration_minutes AS durationMinutes,l.meeting_url AS meetingUrl,l.status,u.full_name AS mentorName
      FROM live_sessions l JOIN course_enrollments e ON e.course_slug=l.course_slug AND e.mentor_id=l.mentor_id AND e.student_id=? JOIN users u ON u.id=l.mentor_id
      WHERE l.status='SCHEDULED' ORDER BY l.starts_at ASC`,[req.user!.id])
    : await rows(`SELECT id,title,description,course_slug AS courseSlug,starts_at AS startsAt,duration_minutes AS durationMinutes,meeting_url AS meetingUrl,status
      FROM live_sessions WHERE mentor_id=? ORDER BY starts_at DESC`,[req.user!.id]);
  res.json({ sessions });
}));
app.post('/api/live-sessions', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const parsed = liveSessionShape.safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Check the title, course, date, duration and meeting link.');
  const { title,courseSlug,description,startsAt,durationMinutes,meetingUrl } = parsed.data;
  if (new Date(startsAt).getTime() <= Date.now()) return fail(res, 400, 'Choose a future session time.');
  const [enrollment] = await rows<RowDataPacket>('SELECT id FROM course_enrollments WHERE mentor_id=? AND course_slug=? LIMIT 1',[req.user!.id,courseSlug]);
  if (!enrollment) return fail(res, 403, 'You can schedule sessions only for assigned courses.');
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO live_sessions (mentor_id,course_slug,title,description,starts_at,duration_minutes,meeting_url) VALUES (?,?,?,?,?,?,?)',[req.user!.id,courseSlug,title,description || null,new Date(startsAt).toISOString().slice(0,19).replace('T',' '),durationMinutes,meetingUrl]);
  res.status(201).json({ id: result.insertId });
}));
app.patch('/api/live-sessions/:id/cancel', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const [result] = await pool.execute<ResultSetHeader>("UPDATE live_sessions SET status='CANCELLED' WHERE id=? AND mentor_id=? AND status='SCHEDULED'",[String(req.params.id),req.user!.id]);
  if (!result.affectedRows) return fail(res, 404, 'Scheduled session not found.');
  res.json({ ok: true });
}));
app.get('/api/learning/assigned-students', auth, allow('mentor'), asyncRoute(async (req, res) => {
  const enrollments = await rows(
    `SELECT u.id AS studentId, u.full_name AS fullName, u.email,
            ce.course_slug AS courseSlug, ce.created_at AS enrolledAt
     FROM course_enrollments ce
     JOIN users u ON u.id=ce.student_id AND u.role='student'
     WHERE ce.mentor_id=?
     ORDER BY u.full_name, u.id, ce.course_slug`,
    [req.user!.id],
  );
  res.json({ enrollments });
}));

app.get('/api/learning/summary', auth, allow('student','mentor'), asyncRoute(async (req, res) => {
  if (req.user!.role === 'student') {
    const enrollments = await rows('SELECT course_slug AS courseSlug,created_at AS joinedAt FROM course_enrollments WHERE student_id=? ORDER BY created_at DESC', [req.user!.id]);
    res.json({ enrollments, studentCount: 0 });
  } else {
    const students = await rows<RowDataPacket>('SELECT COUNT(DISTINCT student_id) AS count FROM course_enrollments WHERE mentor_id=?', [req.user!.id]);
    const courses = await rows('SELECT DISTINCT course_slug AS courseSlug FROM course_enrollments WHERE mentor_id=? ORDER BY course_slug',[req.user!.id]);
    res.json({ enrollments: courses, studentCount: students[0].count });
  }
}));

app.get('/api/enquiries', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const page = Math.max(1,Number(req.query.page) || 1), limit = Math.min(50,Math.max(1,Number(req.query.limit) || 20));
  const conditions = ['1=1']; const params: Array<string | number> = [];
  if (!isManager(req.user)) { conditions.push('e.assigned_to=?'); params.push(req.user!.id); }
  if (typeof req.query.status === 'string' && statuses.includes(req.query.status as typeof statuses[number])) { conditions.push('e.status=?'); params.push(req.query.status); }
  const course = typeof req.query.course === 'string' ? req.query.course.trim() : '';
  if (course && course.length <= 120) { conditions.push('e.course_slug=?'); params.push(course); }
  if (isManager(req.user) && typeof req.query.assigned === 'string' && /^\d+$/.test(req.query.assigned)) { conditions.push('e.assigned_to=?'); params.push(Number(req.query.assigned)); }
  if (typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) { conditions.push('DATE(e.created_at)=?'); params.push(req.query.date); }
  if (req.query.period === 'today') conditions.push('DATE(e.created_at)=UTC_DATE()');
  if (req.query.followups === 'due') {
    const assignee = isManager(req.user) ? '' : 'AND f.assigned_to=?';
    conditions.push(`EXISTS (SELECT 1 FROM follow_ups f WHERE f.enquiry_id=e.id AND f.status='PENDING' AND f.followup_datetime<UTC_TIMESTAMP() ${assignee})`);
    if (!isManager(req.user)) params.push(req.user!.id);
  }
  if (typeof req.query.search === 'string' && req.query.search.trim()) { conditions.push('(e.student_name LIKE ? OR e.email LIKE ? OR e.phone LIKE ? OR e.lead_reference LIKE ?)'); params.push(...Array(4).fill(`%${req.query.search.trim().slice(0,80)}%`)); }
  const where = conditions.join(' AND ');
  const direction = req.query.sort === 'oldest' ? 'ASC' : 'DESC';
  const list = await rows(`SELECT e.*,u.full_name AS assigned_name FROM enquiries e LEFT JOIN users u ON u.id=e.assigned_to WHERE ${where} ORDER BY e.created_at ${direction},e.id ${direction} LIMIT ? OFFSET ?`, [...params,limit,(page-1)*limit]);
  const count = await rows<RowDataPacket>(`SELECT COUNT(*) AS total FROM enquiries e WHERE ${where}`, params);
  res.json({ enquiries: list, total: count[0].total, page, limit });
}));
app.get('/api/enquiries/export', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res,403,'Access denied.');
  const where = isManager(req.user) ? '' : 'WHERE e.assigned_to=?';
  const data = await rows<RowDataPacket>(`SELECT e.lead_reference,e.student_name,e.email,e.phone,e.course_slug,e.status,e.created_at,u.full_name AS assigned_name FROM enquiries e LEFT JOIN users u ON u.id=e.assigned_to ${where} ORDER BY e.created_at DESC LIMIT 10000`,isManager(req.user)?[]:[req.user!.id]);
  const safe = (value: unknown) => { const text = String(value ?? ''); const guarded = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text; return `"${guarded.replaceAll('"','""')}"`; };
  const columns = ['lead_reference','student_name','email','phone','course_slug','status','created_at','assigned_name'];
  const csv = [columns.join(','),...data.map(item=>columns.map(key=>safe(item[key])).join(','))].join('\r\n');
  res.setHeader('Content-Type','text/csv; charset=utf-8'); res.setHeader('Content-Disposition','attachment; filename="skilnq-enquiries.csv"'); res.send(`\uFEFF${csv}`);
}));
app.get('/api/enquiries/:id', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const found = await rows<RowDataPacket & { assigned_to: number | null }>('SELECT * FROM enquiries WHERE id=? OR lead_reference=? LIMIT 1', [String(req.params.id),String(req.params.id)]);
  const lead = found[0]; if (!lead || !canAccessLead(req.user!,lead)) return fail(res, 404, 'Enquiry not found.');
  const [notes,activity,followups,enrollments] = await Promise.all([
    rows('SELECT n.*,u.full_name AS author FROM lead_notes n JOIN users u ON u.id=n.created_by WHERE n.enquiry_id=? ORDER BY n.created_at DESC', [lead.id]),
    rows('SELECT * FROM lead_activity WHERE enquiry_id=? ORDER BY created_at DESC,id DESC', [lead.id]),
    rows('SELECT * FROM follow_ups WHERE enquiry_id=? ORDER BY followup_datetime DESC', [lead.id]),
    isManager(req.user) && lead.status === 'ENROLLED'
      ? rows('SELECT ce.mentor_id AS mentorId FROM course_enrollments ce JOIN users u ON u.id=ce.student_id AND u.role=\'student\' WHERE u.email=? AND ce.course_slug=?', [lead.email, lead.course_slug])
      : [],
  ]);
  res.json({ enquiry: lead, notes, activity, followups, enrollment: enrollments[0] ?? null });
}));
app.patch('/api/enquiries/:id/mentor', auth, allow('sales_manager','super_admin'), asyncRoute(async (req, res) => {
  const parsed = z.object({ mentorId: z.number().int().positive().nullable() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Choose a mentor.');
  const { mentorId } = parsed.data;
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE course_enrollments ce
     JOIN users student ON student.id=ce.student_id AND student.role='student'
     JOIN enquiries e ON e.email=student.email AND e.course_slug=ce.course_slug
     LEFT JOIN users mentor ON mentor.id=? AND mentor.role='mentor' AND mentor.is_active=TRUE
     SET ce.mentor_id=?
     WHERE e.id=? AND e.status='ENROLLED' AND (? IS NULL OR mentor.id IS NOT NULL)`,
    [mentorId, mentorId, String(req.params.id), mentorId],
  );
  if (!result.affectedRows) return fail(res, 400, 'Confirm the enrollment, make sure the student has registered, and choose an active mentor.');
  io.to('managers').emit('lead_assigned', { id: req.params.id });
  res.json({ ok: true });
}));
app.patch('/api/enquiries/:id/status', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const parsed = z.object({ status: z.enum(statuses) }).safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Choose a valid status.');
  const conn = await pool.getConnection();
  try { await conn.beginTransaction();
    const [found] = await conn.execute<RowDataPacket[]>('SELECT id,status,assigned_to FROM enquiries WHERE id=? FOR UPDATE', [req.params.id]);
    const lead = found[0]; if (!lead || !canAccessLead(req.user!,lead)) { await conn.rollback(); return fail(res, 404, 'Enquiry not found.'); }
    await conn.execute('UPDATE enquiries SET status=?,first_contacted_at=IF(?=\'CONTACTED\' AND first_contacted_at IS NULL,UTC_TIMESTAMP(),first_contacted_at) WHERE id=?', [parsed.data.status,parsed.data.status,lead.id]);
    if (parsed.data.status === 'ENROLLED') {
      const [details] = await conn.execute<RowDataPacket[]>('SELECT email,course_slug FROM enquiries WHERE id=?',[lead.id]);
      const [student] = await conn.execute<RowDataPacket[]>("SELECT id FROM users WHERE email=? AND role='student' LIMIT 1",[details[0].email]);
      if (student[0]) await conn.execute('INSERT IGNORE INTO course_enrollments (student_id,course_slug) VALUES (?,?)',[student[0].id,details[0].course_slug]);
    }
    await conn.execute("INSERT INTO lead_activity (enquiry_id,performed_by,activity_type,old_value,new_value,description) VALUES (?,?,'STATUS_CHANGED',?,?,?)", [lead.id,req.user!.id,lead.status,parsed.data.status,`Status changed to ${parsed.data.status}`]);
    await conn.commit(); io.to(`user:${req.user!.id}`).to('managers').emit('lead_status_updated', { id: lead.id, status: parsed.data.status }); res.json({ ok: true });
  } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
}));
app.post('/api/enquiries/:id/notes', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const parsed = z.object({ note: z.string().trim().min(2).max(4000) }).safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Enter a note.');
  const found = await rows<RowDataPacket & { assigned_to: number | null }>('SELECT id,assigned_to FROM enquiries WHERE id=?', [String(req.params.id)]);
  if (!found[0] || !canAccessLead(req.user!,found[0])) return fail(res, 404, 'Enquiry not found.');
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO lead_notes (enquiry_id,created_by,note) VALUES (?,?,?)', [req.params.id,req.user!.id,parsed.data.note]);
  await pool.execute("INSERT INTO lead_activity (enquiry_id,performed_by,activity_type,description) VALUES (?,?,'NOTE_ADDED','Conversation note added')", [req.params.id,req.user!.id]);
  res.status(201).json({ id: result.insertId });
}));
app.patch('/api/enquiries/:id/assign', auth, allow('sales_manager','super_admin'), asyncRoute(async (req, res) => {
  const parsed = z.object({ userId: z.number().int().positive().nullable() }).safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Choose a valid staff member.');
  const conn = await pool.getConnection();
  try { await conn.beginTransaction();
    const [lead] = await conn.execute<RowDataPacket[]>('SELECT id,assigned_to,lead_reference FROM enquiries WHERE id=? FOR UPDATE', [req.params.id]);
    if (!lead[0]) { await conn.rollback(); return fail(res, 404, 'Enquiry not found.'); }
    if (parsed.data.userId) { const [staff] = await conn.execute<RowDataPacket[]>("SELECT id FROM users WHERE id=? AND role='counsellor' AND is_active=TRUE", [parsed.data.userId]); if (!staff[0]) { await conn.rollback(); return fail(res, 400, 'Choose an active counsellor.'); } }
    await conn.execute('UPDATE enquiries SET assigned_to=? WHERE id=?', [parsed.data.userId,req.params.id]);
    await conn.execute("UPDATE follow_ups SET assigned_to=? WHERE enquiry_id=? AND status='PENDING'",[parsed.data.userId || req.user!.id,req.params.id]);
    if (lead[0].assigned_to && Number(lead[0].assigned_to) !== parsed.data.userId) await conn.execute('DELETE FROM notifications WHERE enquiry_id=? AND user_id=?',[req.params.id,lead[0].assigned_to]);
    await conn.execute("INSERT INTO lead_activity (enquiry_id,performed_by,activity_type,old_value,new_value,description) VALUES (?,?,'ASSIGNED',?,?,'Lead assignment changed')", [req.params.id,req.user!.id,String(lead[0].assigned_to || ''),String(parsed.data.userId || '')]);
    const note = parsed.data.userId ? await createNotification(conn,parsed.data.userId,Number(req.params.id),'LEAD_ASSIGNED','Lead assigned',`You were assigned ${lead[0].lead_reference}`) : null;
    await conn.commit(); if (lead[0].assigned_to) io.to(`user:${lead[0].assigned_to}`).emit('lead_assigned',{ id: req.params.id }); if (note) { io.to(`user:${note.userId}`).emit('notification_created',note); io.to(`user:${note.userId}`).emit('lead_assigned',{ id: req.params.id }); } res.json({ ok: true });
  } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
}));
app.get('/api/notifications', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  res.json({ notifications: await rows('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 100', [req.user!.id]) });
}));
app.patch('/api/notifications/:id/read', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  await pool.execute('UPDATE notifications SET is_read=TRUE,read_at=UTC_TIMESTAMP() WHERE id=? AND user_id=?', [req.params.id,req.user!.id]);
  io.to(`user:${req.user!.id}`).emit('notification_read',{ id: req.params.id }); res.json({ ok: true });
}));
app.patch('/api/notifications/read-all', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  await pool.execute('UPDATE notifications SET is_read=TRUE,read_at=UTC_TIMESTAMP() WHERE user_id=? AND is_read=FALSE', [req.user!.id]);
  io.to(`user:${req.user!.id}`).emit('notification_read',{ all: true }); res.json({ ok: true });
}));
app.get('/api/followups', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const where = isManager(req.user) ? '' : 'WHERE e.assigned_to=?';
  res.json({ followups: await rows(`SELECT f.*,e.lead_reference,e.student_name,e.phone FROM follow_ups f JOIN enquiries e ON e.id=f.enquiry_id ${where} ORDER BY f.followup_datetime ASC`,isManager(req.user) ? [] : [req.user!.id]) });
}));
app.post('/api/followups', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const parsed = z.object({ enquiryId: z.number().int().positive(), followupAt: z.iso.datetime(), notes: z.string().max(3000).optional() }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Enter a valid follow-up date and enquiry.');
  const found = await rows<RowDataPacket & { assigned_to: number | null }>('SELECT id,assigned_to FROM enquiries WHERE id=?', [parsed.data.enquiryId]);
  if (!found[0] || !canAccessLead(req.user!,found[0])) return fail(res, 404, 'Enquiry not found.');
  const assignee = Number(found[0].assigned_to || req.user!.id);
  const [result] = await pool.execute<ResultSetHeader>('INSERT INTO follow_ups (enquiry_id,assigned_to,followup_datetime,notes) VALUES (?,?,?,?)', [parsed.data.enquiryId,assignee,new Date(parsed.data.followupAt).toISOString().slice(0,19).replace('T',' '),parsed.data.notes || null]);
  await pool.execute("INSERT INTO lead_activity (enquiry_id,performed_by,activity_type,description) VALUES (?,?,'FOLLOWUP_CREATED','Follow-up scheduled')", [parsed.data.enquiryId,req.user!.id]);
  io.to(`user:${assignee}`).emit('followup_created',{ id: result.insertId,enquiryId: parsed.data.enquiryId }); res.status(201).json({ id: result.insertId });
}));
app.patch('/api/followups/:id/complete', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const [result] = await pool.execute<ResultSetHeader>(`UPDATE follow_ups SET status='COMPLETED',completed_at=UTC_TIMESTAMP() WHERE id=? ${isManager(req.user) ? '' : 'AND assigned_to=?'}`,isManager(req.user) ? [req.params.id] : [req.params.id,req.user!.id]);
  if (!result.affectedRows) return fail(res, 404, 'Follow-up not found.'); res.json({ ok: true });
}));
app.get('/api/dashboard/summary', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const where = isManager(req.user) ? '' : 'WHERE assigned_to=?'; const params = isManager(req.user) ? [] : [req.user!.id];
  const [summary] = await rows<RowDataPacket>(`SELECT COUNT(*) AS total, SUM(DATE(created_at)=UTC_DATE()) AS today, SUM(status='NEW') AS newLeads, SUM(status='CONTACTED') AS contacted, SUM(status='INTERESTED') AS interested, SUM(status='ENROLLED') AS enrolled FROM enquiries ${where}`,params);
  const [due] = await rows<RowDataPacket>(`SELECT COUNT(*) AS pending, SUM(followup_datetime<UTC_TIMESTAMP()) AS overdue FROM follow_ups ${isManager(req.user) ? '' : 'WHERE assigned_to=?'} ${isManager(req.user) ? 'WHERE' : 'AND'} status='PENDING'`,params);
  res.json({ summary: { ...summary,...due,conversionRate: summary.total ? Math.round((summary.enrolled || 0)*100/summary.total) : 0 } });
}));
app.get('/api/dashboard/reports', auth, asyncRoute(async (req, res) => {
  if (!isStaff(req.user)) return fail(res, 403, 'Access denied.');
  const where = isManager(req.user) ? '' : 'WHERE assigned_to=?';
  const params = isManager(req.user) ? [] : [req.user!.id];
  const [daily,courses,statusesReport] = await Promise.all([
    rows(`SELECT DATE(created_at) AS day,COUNT(*) AS count FROM enquiries ${where} GROUP BY DATE(created_at) ORDER BY day DESC LIMIT 14`,params),
    rows(`SELECT course_slug AS course,COUNT(*) AS count FROM enquiries ${where} GROUP BY course_slug ORDER BY count DESC`,params),
    rows(`SELECT status,COUNT(*) AS count FROM enquiries ${where} GROUP BY status ORDER BY count DESC`,params),
  ]);
  res.json({ daily: daily.reverse(), courses, statuses: statusesReport });
}));
app.get('/api/admin/users', auth, allow('super_admin','sales_manager'), asyncRoute(async (req, res) => {
  res.json({ users: await rows("SELECT id,full_name,email,role,is_active,created_at FROM users WHERE role IN ('mentor','counsellor','sales_manager') ORDER BY created_at DESC") });
}));
app.post('/api/admin/users', auth, allow('super_admin'), asyncRoute(async (req, res) => {
  const parsed = z.object({ fullName: z.string().trim().min(2).max(160), email: z.email(), password: z.string().min(12), role: z.enum(['mentor','counsellor','sales_manager']) }).safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Check name, email, role and password (12+ characters).');
  const { fullName,email,password,role } = parsed.data;
  try { const [result] = await pool.execute<ResultSetHeader>('INSERT INTO users (full_name,email,password_hash,role) VALUES (?,?,?,?)',[fullName,email.toLowerCase(),await bcrypt.hash(password,12),role]); res.status(201).json({ id: result.insertId }); }
  catch (error) { if ((error as { code?: string }).code === 'ER_DUP_ENTRY') return fail(res, 409, 'Email already exists.'); throw error; }
}));
app.patch('/api/admin/users/:id/status', auth, allow('super_admin'), asyncRoute(async (req, res) => {
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body); if (!parsed.success) return fail(res, 400, 'Choose active or inactive.');
  if (Number(req.params.id) === req.user!.id) return fail(res, 400, 'You cannot deactivate your own account.');
  await pool.execute("UPDATE users SET is_active=? WHERE id=? AND role IN ('mentor','counsellor','sales_manager')", [parsed.data.active,req.params.id]);
  if (!parsed.data.active) { await pool.execute('DELETE FROM sessions WHERE user_id=?',[req.params.id]); io.in(`user:${req.params.id}`).disconnectSockets(true); } res.json({ ok: true });
}));
app.get('/api/admin/enrollments', auth, allow('super_admin'), asyncRoute(async (_req, res) => {
  const enrollments = await rows('SELECT e.id,e.course_slug AS courseSlug,e.mentor_id AS mentorId,u.full_name AS studentName,u.email AS studentEmail FROM course_enrollments e JOIN users u ON u.id=e.student_id ORDER BY e.created_at DESC');
  res.json({ enrollments });
}));
app.patch('/api/admin/enrollments/:id/mentor', auth, allow('super_admin'), asyncRoute(async (req, res) => {
  const parsed = z.object({ mentorId: z.number().int().positive().nullable() }).safeParse(req.body);
  if (!parsed.success) return fail(res,400,'Choose a mentor.');
  if (parsed.data.mentorId) {
    const found = await rows<RowDataPacket>("SELECT id FROM users WHERE id=? AND role='mentor' AND is_active=TRUE",[parsed.data.mentorId]);
    if (!found[0]) return fail(res,400,'Choose an active mentor.');
  }
  const [result] = await pool.execute<ResultSetHeader>('UPDATE course_enrollments SET mentor_id=? WHERE id=?',[parsed.data.mentorId,req.params.id]);
  if (!result.affectedRows) return fail(res,404,'Enrollment not found.');
  res.json({ ok: true });
}));

io.use(async (socket, next) => {
  try { const raw = socket.handshake.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`))?.split('=')[1];
    const user = await sessionUser(raw); if (!user || !isStaff(user)) return next(new Error('Unauthorized'));
    socket.data.user = user; next();
  } catch { next(new Error('Unauthorized')); }
});
io.on('connection', socket => { const user = socket.data.user as User; socket.join(`user:${user.id}`); if (isManager(user)) socket.join('managers'); });

async function sendDueReminders() {
  const conn = await pool.getConnection();
  const outgoing: Array<{ id: number; userId: number; enquiryId: number; type: string; title: string; message: string; isRead: boolean; createdAt: string }> = [];
  try { await conn.beginTransaction();
    const [due] = await conn.execute<RowDataPacket[]>("SELECT f.id,f.enquiry_id,f.assigned_to,e.lead_reference FROM follow_ups f JOIN enquiries e ON e.id=f.enquiry_id WHERE f.status='PENDING' AND f.reminder_sent_at IS NULL AND f.followup_datetime<=UTC_TIMESTAMP() ORDER BY f.followup_datetime LIMIT 50 FOR UPDATE");
    for (const item of due) { outgoing.push(await createNotification(conn,item.assigned_to,item.enquiry_id,'FOLLOWUP_DUE','Follow-up due',`Follow up on ${item.lead_reference}`)); await conn.execute('UPDATE follow_ups SET reminder_sent_at=UTC_TIMESTAMP() WHERE id=?',[item.id]); }
    await conn.commit(); for (const note of outgoing) io.to(`user:${note.userId}`).emit('notification_created',note);
  } catch (error) { await conn.rollback(); console.error('Follow-up reminder failed:',error); } finally { conn.release(); }
}
setInterval(() => { void sendDueReminders(); },60_000).unref();
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => { console.error('API error:',error); if (!res.headersSent) fail(res,500,'Something went wrong. Please try again.'); });
server.listen(port, () => console.log(`SkilnQ API listening on ${port}`));
export { server };
