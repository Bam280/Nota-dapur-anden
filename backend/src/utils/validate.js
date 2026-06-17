// Minimal hand-rolled validation helpers — keeps the dependency surface small.
import { badRequest } from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireString(value, field, { min = 1, max = 500, trim = true } = {}) {
  let v = value;
  if (typeof v !== 'string') throw badRequest(`${field} harus berupa teks`);
  if (trim) v = v.trim();
  if (v.length < min) throw badRequest(`${field} wajib diisi`);
  if (v.length > max) throw badRequest(`${field} terlalu panjang (maks ${max} karakter)`);
  return v;
}

export function optionalString(value, { max = 500, trim = true } = {}) {
  if (value === undefined || value === null) return '';
  let v = String(value);
  if (trim) v = v.trim();
  if (v.length > max) v = v.slice(0, max);
  return v;
}

export function requireEmail(value) {
  const v = requireString(value, 'Email', { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(v)) throw badRequest('Format email tidak valid');
  return v;
}

export function requirePassword(value) {
  if (typeof value !== 'string' || value.length < 6) {
    throw badRequest('Kata sandi minimal 6 karakter');
  }
  if (value.length > 200) throw badRequest('Kata sandi terlalu panjang');
  return value;
}

export function toNumber(value, field, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw badRequest(`${field} harus berupa angka`);
  if (integer && !Number.isInteger(n)) throw badRequest(`${field} harus bilangan bulat`);
  if (n < min || n > max) throw badRequest(`${field} di luar rentang yang diizinkan`);
  return n;
}
