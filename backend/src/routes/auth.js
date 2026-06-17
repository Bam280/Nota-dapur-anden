import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { queryOne, run, withTransaction } from '../db/index.js';
import { signToken, authRequired } from '../middleware/auth.js';
import { asyncHandler, conflict, unauthorized, badRequest } from '../utils/errors.js';
import { requireEmail, requirePassword, optionalString } from '../utils/validate.js';
import { config } from '../config.js';

const router = Router();

const publicUser = (u) => ({ id: u.id, email: u.email, isAdmin: !!u.is_admin });
// A valid-but-unmatchable hash so login does a real bcrypt compare even when the
// email doesn't exist (defends against timing-based user enumeration).
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8DvY1xJ1234567890abcdefghijklmno';

// POST /auth/register — create account + default settings row.
router.post('/register', asyncHandler(async (req, res) => {
  const email = requireEmail(req.body.email);
  const password = requirePassword(req.body.password);
  const namaWarung = optionalString(req.body.namaWarung, { max: 120 }) || 'Warung Saya';

  if (await queryOne('SELECT id FROM users WHERE email = $1', [email])) {
    throw conflict('Email sudah terdaftar');
  }

  // New warungs inherit the platform's default PPN rate (0 when the feature is off).
  const cfg = await queryOne('SELECT ppn_enabled, ppn_rate FROM app_config WHERE id = 1');
  const defaultPajak = cfg && cfg.ppn_enabled ? Number(cfg.ppn_rate) : 0;

  const hash = await bcrypt.hash(password, 10);
  const user = await withTransaction(async (client) => {
    const { rows } = await client.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, is_admin',
      [email, hash],
    );
    const created = rows[0];
    await client.query(
      'INSERT INTO settings (user_id, nama, email, sejak, pajak) VALUES ($1, $2, $3, $4, $5)',
      [created.id, namaWarung, email, new Date().getUTCFullYear(), defaultPajak],
    );
    return created;
  });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

// POST /auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = requireEmail(req.body.email);
  // Don't apply the registration password policy here — any malformed or wrong
  // credential should yield a uniform 401, never a 400 that leaks the policy.
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const user = await queryOne('SELECT * FROM users WHERE email = $1', [email]);
  const ok = password.length > 0 && await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Email atau kata sandi salah');

  res.json({ token: signToken(user), user: publicUser(user) });
}));

// GET /auth/me — current user from token.
router.get('/me', authRequired, asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

// POST /auth/logout — stateless JWT, so this is a client-side token discard.
// Provided for API completeness / future token-blacklist support.
router.post('/logout', authRequired, asyncHandler(async (_req, res) => {
  res.json({ ok: true });
}));

// POST /auth/forgot-password — issue a reset token.
// In a real deployment this token is emailed to the user. With no mail provider
// configured we return it in dev so the flow is testable end-to-end.
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const email = requireEmail(req.body.email);
  const user = await queryOne('SELECT id FROM users WHERE email = $1', [email]);

  // Always respond 200 so attackers can't enumerate registered emails.
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
    await run(
      'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expires],
    );
    const resetLink = `${config.appUrl}/reset-password?token=${token}`;
    if (!config.isProd) {
      return res.json({
        message: 'Tautan reset telah dibuat (mode dev).',
        resetToken: token,
        resetLink,
      });
    }
  }
  res.json({ message: 'Jika email terdaftar, tautan reset telah dikirim.' });
}));

// POST /auth/reset-password — consume a reset token, set a new password.
router.post('/reset-password', asyncHandler(async (req, res) => {
  const token = optionalString(req.body.token, { max: 200 });
  if (!token) throw badRequest('Token wajib diisi');
  const password = requirePassword(req.body.password);

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const reset = await queryOne(
    `SELECT * FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       ORDER BY id DESC LIMIT 1`,
    [tokenHash],
  );
  if (!reset) throw badRequest('Token reset tidak valid atau kedaluwarsa');

  const hash = await bcrypt.hash(password, 10);
  await withTransaction(async (client) => {
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, reset.user_id]);
    await client.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [reset.id]);
  });

  res.json({ message: 'Kata sandi berhasil diperbarui.' });
}));

export default router;
