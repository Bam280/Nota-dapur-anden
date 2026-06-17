// Centralized configuration, loaded from environment with sensible dev defaults.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const resolve = (p) => (path.isAbsolute(p) ? p : path.resolve(root, p));
const bool = (v) => v === 'true' || v === '1';

export const config = {
  port: Number(process.env.PORT) || 4000,
  isProd: process.env.NODE_ENV === 'production',

  databaseUrl: process.env.DATABASE_URL || 'postgres://dapur:dapur@localhost:5432/dapur_anden',
  databaseSsl: bool(process.env.DATABASE_SSL),

  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  uploadDir: resolve(process.env.UPLOAD_DIR || './data/uploads'),
  // Google Cloud Storage bucket for logo uploads. When set, logos are stored in
  // GCS instead of local disk (required on stateless hosts like Cloud Run).
  gcsBucket: process.env.GCS_BUCKET || '',
  // Static PWA directory the backend serves at "/". Defaults to ../frontend.
  publicDir: resolve(process.env.PUBLIC_DIR || '../frontend'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  appUrl: process.env.APP_URL || 'http://localhost:4000',
};

// Fail fast in production if the JWT secret was never set.
if (config.isProd && config.jwtSecret === 'dev-insecure-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}
