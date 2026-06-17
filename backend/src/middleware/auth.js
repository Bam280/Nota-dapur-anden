import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { queryOne } from '../db/index.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

// Express middleware: verifies the Bearer token and attaches req.user.
export async function authRequired(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Token tidak ditemukan'));
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await queryOne('SELECT id, email, is_admin FROM users WHERE id = $1', [payload.sub]);
    if (!user) return next(unauthorized('Pengguna tidak ditemukan'));
    req.user = user;
    next();
  } catch {
    next(unauthorized('Token tidak valid atau kedaluwarsa'));
  }
}

// Express middleware: authenticate, then require the platform-admin flag.
// Use after the route stack so it composes: `router.use(adminRequired)`.
export async function adminRequired(req, res, next) {
  await authRequired(req, res, (err) => {
    if (err) return next(err);
    if (!req.user?.is_admin) return next(forbidden('Khusus admin'));
    next();
  });
}
