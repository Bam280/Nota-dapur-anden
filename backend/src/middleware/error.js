import { config } from '../config.js';
import { HttpError } from '../utils/errors.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' });
}

// Central error formatter. Known HttpErrors pass their status/message through;
// anything else is treated as a 500 and the detail is hidden in production.
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // multer file-size / upload errors
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Ukuran file terlalu besar (maks 2MB)' });
  }
  if (err?.message === 'INVALID_FILE_TYPE') {
    return res.status(400).json({ error: 'Tipe file tidak didukung (hanya PNG/JPG/WEBP)' });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Terjadi kesalahan pada server',
    ...(config.isProd ? {} : { detail: String(err?.message || err) }),
  });
}
