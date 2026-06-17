import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler, notFound } from '../utils/errors.js';
import { queryOne, run } from '../db/index.js';
import { optionalString, toNumber } from '../utils/validate.js';
import { storage } from '../services/storage.js';

const router = Router();
router.use(authRequired);

function serializeSettings(row, req) {
  return {
    nama: row.nama,
    sejak: row.sejak,
    alamat: row.alamat,
    telp: row.telp,
    email: row.email,
    pajak: Number(row.pajak),
    mata: row.mata,
    // Absolute URL the frontend can drop straight into an <img src>.
    logoUrl: row.logo_path ? `${req.protocol}://${req.get('host')}/uploads/${row.logo_path}` : null,
    updatedAt: row.updated_at,
  };
}

async function getSettingsRow(userId) {
  const row = await queryOne('SELECT * FROM settings WHERE user_id = $1', [userId]);
  if (!row) throw notFound('Pengaturan tidak ditemukan');
  return row;
}

// GET /settings
router.get('/', asyncHandler(async (req, res) => {
  res.json(serializeSettings(await getSettingsRow(req.user.id), req));
}));

// PUT /settings — partial update of the warung profile.
router.put('/', asyncHandler(async (req, res) => {
  const current = await getSettingsRow(req.user.id);
  const b = req.body;
  const next = {
    nama: b.nama !== undefined ? optionalString(b.nama, { max: 120 }) || current.nama : current.nama,
    sejak: b.sejak !== undefined ? toNumber(b.sejak, 'Sejak', { min: 1900, max: 2100, integer: true }) : current.sejak,
    alamat: b.alamat !== undefined ? optionalString(b.alamat, { max: 300 }) : current.alamat,
    telp: b.telp !== undefined ? optionalString(b.telp, { max: 40 }) : current.telp,
    email: b.email !== undefined ? optionalString(b.email, { max: 254 }) : current.email,
    pajak: b.pajak !== undefined ? toNumber(b.pajak, 'Pajak', { min: 0, max: 100 }) : Number(current.pajak),
    mata: b.mata !== undefined ? optionalString(b.mata, { max: 8 }) || current.mata : current.mata,
  };
  await run(
    `UPDATE settings SET nama = $1, sejak = $2, alamat = $3, telp = $4, email = $5,
       pajak = $6, mata = $7, updated_at = now() WHERE user_id = $8`,
    [next.nama, next.sejak, next.alamat, next.telp, next.email, next.pajak, next.mata, req.user.id],
  );
  res.json(serializeSettings(await getSettingsRow(req.user.id), req));
}));

// ── Logo upload ────────────────────────────────────────────────
const ALLOWED = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
// Keep the bytes in memory so the storage layer (disk or GCS) decides where
// they ultimately land.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (_req, file, cb) =>
    ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('INVALID_FILE_TYPE')),
});

// POST /settings/logo  (multipart/form-data, field name: "logo")
router.post('/logo', upload.single('logo'), asyncHandler(async (req, res) => {
  if (!req.file) throw notFound('File logo tidak ditemukan');
  const current = await getSettingsRow(req.user.id);
  const filename = `logo_${req.user.id}_${crypto.randomBytes(6).toString('hex')}${ALLOWED[req.file.mimetype]}`;
  await storage.save(filename, req.file.buffer, req.file.mimetype);
  // Remove the previous logo so uploads don't accumulate (best-effort).
  if (current.logo_path) await storage.delete(current.logo_path);
  await run('UPDATE settings SET logo_path = $1, updated_at = now() WHERE user_id = $2',
    [filename, req.user.id]);
  res.json(serializeSettings(await getSettingsRow(req.user.id), req));
}));

export default router;
