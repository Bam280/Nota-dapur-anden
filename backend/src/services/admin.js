// Admin (platform-owner) service: cross-warung aggregation, user management,
// platform-wide receipt browsing, and the global PPN config. Unlike the per-user
// services, these queries intentionally span ALL users — every entry point here
// is reachable only behind `adminRequired`.
import bcrypt from 'bcryptjs';
import { queryOne, query, run, withTransaction } from '../db/index.js';
import { conflict, notFound } from '../utils/errors.js';
import { requireEmail, requirePassword, optionalString, toNumber } from '../utils/validate.js';
import { localBoundaries, WIB_OFFSET, DAY_LABELS } from './dashboard.js';

const iso = (d) => d.toISOString();

// Platform-wide sales sum over a UTC half-open range [start, end).
async function sumRangeAll(startISO, endISO) {
  const row = await queryOne(
    `SELECT COALESCE(SUM(total), 0)::bigint AS sum, COUNT(*)::int AS count
       FROM receipts WHERE issued_at >= $1 AND issued_at < $2`,
    [startISO, endISO],
  );
  return { sum: Number(row.sum), count: row.count };
}

const trend = (curr, prev) => {
  if (prev > 0) return Math.round(((curr - prev) / prev) * 100);
  return curr > 0 ? 100 : 0;
};

// ── Overview (admin dashboard) ──────────────────────────────────
export async function getOverview(tzOffsetMin = WIB_OFFSET) {
  const { Y, M, D, mk } = localBoundaries(tzOffsetMin);

  const totals = await queryOne(`SELECT
      (SELECT COUNT(*)::int FROM users)                 AS users,
      (SELECT COUNT(*)::int FROM users WHERE is_admin)  AS admins,
      (SELECT COUNT(*)::int FROM receipts)              AS receipts,
      (SELECT COALESCE(SUM(total), 0)::bigint FROM receipts) AS sales,
      (SELECT COUNT(DISTINCT user_id)::int FROM receipts)    AS active_warungs`);

  const today = await sumRangeAll(iso(mk(Y, M, D)), iso(mk(Y, M, D + 1)));
  const yesterday = await sumRangeAll(iso(mk(Y, M, D - 1)), iso(mk(Y, M, D)));
  const month = await sumRangeAll(iso(mk(Y, M, 1)), iso(mk(Y, M + 1, 1)));
  const prevMonth = await sumRangeAll(iso(mk(Y, M - 1, 1)), iso(mk(Y, M, 1)));
  const year = await sumRangeAll(iso(mk(Y, 0, 1)), iso(mk(Y + 1, 0, 1)));
  const prevYear = await sumRangeAll(iso(mk(Y - 1, 0, 1)), iso(mk(Y, 0, 1)));

  // Last 7 days ending today, labelled by weekday (matches the user dashboard).
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const start = mk(Y, M, D - i);
    const { sum } = await sumRangeAll(iso(start), iso(mk(Y, M, D - i + 1)));
    const localDay = new Date(start.getTime() + tzOffsetMin * 60000).getUTCDay();
    week.push({ d: DAY_LABELS[localDay], date: iso(start).slice(0, 10), v: sum });
  }

  const topWarungs = (await query(`
    SELECT u.id, u.email, COALESCE(s.nama, '—') AS nama,
           COUNT(r.id)::int AS receipt_count,
           COALESCE(SUM(r.total), 0)::bigint AS total_sales
      FROM users u
      LEFT JOIN settings s ON s.user_id = u.id
      LEFT JOIN receipts r ON r.user_id = u.id
     GROUP BY u.id, u.email, s.nama
     ORDER BY total_sales DESC, receipt_count DESC
     LIMIT 6`)).map((w) => ({
    id: w.id, email: w.email, nama: w.nama,
    receiptCount: w.receipt_count, totalSales: Number(w.total_sales),
  }));

  const recentReceipts = (await query(`
    SELECT r.id, r.invoice_no, r.customer, r.issued_at, r.total,
           r.user_id, COALESCE(s.nama, '—') AS warung
      FROM receipts r
      LEFT JOIN settings s ON s.user_id = r.user_id
     ORDER BY r.issued_at DESC, r.id DESC
     LIMIT 8`)).map(serializeAdminReceipt);

  return {
    totals: {
      users: totals.users, admins: totals.admins, activeWarungs: totals.active_warungs,
      receipts: totals.receipts, sales: Number(totals.sales),
    },
    today: { total: today.sum, count: today.count, trend: trend(today.sum, yesterday.sum) },
    month: { total: month.sum, count: month.count, trend: trend(month.sum, prevMonth.sum) },
    year: { total: year.sum, count: year.count, trend: trend(year.sum, prevYear.sum) },
    week,
    topWarungs,
    recentReceipts,
  };
}

// ── Users ───────────────────────────────────────────────────────
const serializeUserRow = (u) => ({
  id: u.id,
  email: u.email,
  isAdmin: !!u.is_admin,
  createdAt: u.created_at,
  nama: u.nama,
  pajak: Number(u.pajak ?? 0),
  receiptCount: u.receipt_count ?? 0,
  totalSales: Number(u.total_sales ?? 0),
  lastReceiptAt: u.last_at || null,
});

export async function listUsers({ search = '', sort = 'sales' } = {}) {
  const params = [];
  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE (u.email ILIKE $1 OR s.nama ILIKE $1)`;
  }
  const order = sort === 'newest' ? 'u.created_at DESC'
    : sort === 'receipts' ? 'receipt_count DESC'
    : sort === 'name' ? 's.nama ASC NULLS LAST'
    : 'total_sales DESC';

  const rows = await query(`
    SELECT u.id, u.email, u.is_admin, u.created_at,
           COALESCE(s.nama, '—') AS nama, COALESCE(s.pajak, 0) AS pajak,
           COALESCE(agg.cnt, 0)::int     AS receipt_count,
           COALESCE(agg.total, 0)::bigint AS total_sales,
           agg.last_at
      FROM users u
      LEFT JOIN settings s ON s.user_id = u.id
      LEFT JOIN (SELECT user_id, COUNT(*) AS cnt, SUM(total) AS total, MAX(issued_at) AS last_at
                   FROM receipts GROUP BY user_id) agg ON agg.user_id = u.id
      ${where}
     ORDER BY ${order}, u.id ASC`, params);
  return rows.map(serializeUserRow);
}

export async function getUser(id) {
  const u = await queryOne(`
    SELECT u.id, u.email, u.is_admin, u.created_at,
           s.nama, s.alamat, s.telp, s.email AS warung_email, s.pajak, s.mata, s.sejak,
           COALESCE(agg.cnt, 0)::int     AS receipt_count,
           COALESCE(agg.total, 0)::bigint AS total_sales,
           agg.last_at
      FROM users u
      LEFT JOIN settings s ON s.user_id = u.id
      LEFT JOIN (SELECT user_id, COUNT(*) AS cnt, SUM(total) AS total, MAX(issued_at) AS last_at
                   FROM receipts GROUP BY user_id) agg ON agg.user_id = u.id
     WHERE u.id = $1`, [id]);
  if (!u) throw notFound('Pengguna tidak ditemukan');

  const recent = await query(
    `SELECT id, invoice_no, customer, issued_at, total, user_id
       FROM receipts WHERE user_id = $1 ORDER BY issued_at DESC, id DESC LIMIT 10`,
    [id],
  );
  return {
    ...serializeUserRow(u),
    profile: {
      nama: u.nama, alamat: u.alamat, telp: u.telp, email: u.warung_email,
      mata: u.mata, sejak: u.sejak,
    },
    recentReceipts: recent.map((r) => serializeAdminReceipt({ ...r, warung: u.nama })),
  };
}

export async function createUser({ email, password, namaWarung, isAdmin = false } = {}) {
  const e = requireEmail(email);
  const pw = requirePassword(password);
  const nama = optionalString(namaWarung, { max: 120 }) || 'Warung Saya';
  if (await queryOne('SELECT id FROM users WHERE email = $1', [e])) {
    throw conflict('Email sudah terdaftar');
  }
  const cfg = await getConfig();
  const defaultPajak = cfg.ppnEnabled ? cfg.ppnRate : 0;
  const hash = await bcrypt.hash(pw, 10);
  const id = await withTransaction(async (client) => {
    const { rows } = await client.query(
      'INSERT INTO users (email, password_hash, is_admin) VALUES ($1, $2, $3) RETURNING id',
      [e, hash, !!isAdmin],
    );
    await client.query(
      'INSERT INTO settings (user_id, nama, email, sejak, pajak) VALUES ($1, $2, $3, $4, $5)',
      [rows[0].id, nama, e, new Date().getUTCFullYear(), defaultPajak],
    );
    return rows[0].id;
  });
  return getUser(id);
}

export async function updateUser(id, patch = {}) {
  const exists = await queryOne('SELECT id FROM users WHERE id = $1', [id]);
  if (!exists) throw notFound('Pengguna tidak ditemukan');

  if (patch.isAdmin !== undefined) {
    await run('UPDATE users SET is_admin = $1 WHERE id = $2', [!!patch.isAdmin, id]);
  }
  const sets = [];
  const params = [];
  if (patch.nama !== undefined) {
    params.push(optionalString(patch.nama, { max: 120 }) || 'Warung Saya');
    sets.push(`nama = $${params.length}`);
  }
  if (patch.pajak !== undefined) {
    params.push(toNumber(patch.pajak, 'Pajak', { min: 0, max: 100 }));
    sets.push(`pajak = $${params.length}`);
  }
  if (sets.length) {
    params.push(id);
    await run(`UPDATE settings SET ${sets.join(', ')}, updated_at = now() WHERE user_id = $${params.length}`, params);
  }
  return getUser(id);
}

export async function setUserPassword(id, password) {
  const pw = requirePassword(password);
  const exists = await queryOne('SELECT id FROM users WHERE id = $1', [id]);
  if (!exists) throw notFound('Pengguna tidak ditemukan');
  const hash = await bcrypt.hash(pw, 10);
  await run('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, id]);
}

export async function deleteUser(id) {
  const { rowCount } = await run('DELETE FROM users WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Pengguna tidak ditemukan');
}

// ── Platform-wide receipts ──────────────────────────────────────
function serializeAdminReceipt(r) {
  return {
    id: r.id,
    invoiceNo: r.invoice_no,
    customer: r.customer || '',
    issuedAt: r.issued_at instanceof Date ? r.issued_at.toISOString() : r.issued_at,
    paymentMethod: r.payment_method,
    taxRate: r.tax_rate != null ? Number(r.tax_rate) : undefined,
    subtotal: r.subtotal,
    taxAmount: r.tax_amount,
    total: r.total,
    userId: r.user_id,
    warung: r.warung,
  };
}

// Build a UTC range for a 'YYYY-MM' month interpreted in the given tz, or null.
function monthRange(month, tzOffsetMin) {
  const m = /^(\d{4})-(\d{2})$/.exec(month || '');
  if (!m) return null;
  const off = tzOffsetMin * 60000;
  const Y = Number(m[1]);
  const Mo = Number(m[2]) - 1;
  return {
    start: new Date(Date.UTC(Y, Mo, 1) - off).toISOString(),
    end: new Date(Date.UTC(Y, Mo + 1, 1) - off).toISOString(),
  };
}

export async function listAdminReceipts({ month, userId, search = '', limit = 50, offset = 0, tzOffsetMin = WIB_OFFSET } = {}) {
  const params = [];
  const conds = [];
  const range = monthRange(month, tzOffsetMin);
  if (range) {
    params.push(range.start); conds.push(`r.issued_at >= $${params.length}`);
    params.push(range.end); conds.push(`r.issued_at < $${params.length}`);
  }
  if (userId) { params.push(userId); conds.push(`r.user_id = $${params.length}`); }
  if (search) {
    params.push(`%${search}%`);
    conds.push(`(r.customer ILIKE $${params.length} OR r.invoice_no ILIKE $${params.length} OR s.nama ILIKE $${params.length})`);
  }
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';

  const summary = await queryOne(
    `SELECT COUNT(*)::int AS n, COALESCE(SUM(r.total), 0)::bigint AS sum
       FROM receipts r LEFT JOIN settings s ON s.user_id = r.user_id ${where}`,
    params,
  );

  const limIdx = params.push(limit);
  const offIdx = params.push(offset);
  const rows = await query(
    `SELECT r.id, r.invoice_no, r.customer, r.issued_at, r.payment_method,
            r.subtotal, r.tax_amount, r.tax_rate, r.total, r.user_id,
            COALESCE(s.nama, '—') AS warung
       FROM receipts r LEFT JOIN settings s ON s.user_id = r.user_id
       ${where}
      ORDER BY r.issued_at DESC, r.id DESC
      LIMIT $${limIdx} OFFSET $${offIdx}`,
    params,
  );

  return {
    total: summary.n,
    sum: Number(summary.sum),
    limit,
    offset,
    month: month || null,
    receipts: rows.map(serializeAdminReceipt),
  };
}

// Distinct months (newest-first) that actually have receipts — feeds the picker.
export async function listReceiptMonths(tzOffsetMin = WIB_OFFSET) {
  const rows = await query(
    `SELECT to_char((issued_at AT TIME ZONE 'UTC') + ($1 || ' minutes')::interval, 'YYYY-MM') AS ym,
            COUNT(*)::int AS count, COALESCE(SUM(total), 0)::bigint AS sum
       FROM receipts
      GROUP BY ym
      ORDER BY ym DESC`,
    [tzOffsetMin],
  );
  return rows.map((r) => ({ month: r.ym, count: r.count, sum: Number(r.sum) }));
}

// ── Global PPN / app config ─────────────────────────────────────
export async function getConfig() {
  const c = await queryOne('SELECT * FROM app_config WHERE id = 1');
  if (!c) return { ppnEnabled: true, ppnRate: 11, ppnLabel: 'PPN', updatedAt: null };
  return {
    ppnEnabled: !!c.ppn_enabled,
    ppnRate: Number(c.ppn_rate),
    ppnLabel: c.ppn_label,
    updatedAt: c.updated_at,
  };
}

export async function updateConfig(patch = {}) {
  const cur = await queryOne('SELECT * FROM app_config WHERE id = 1');
  const ppnEnabled = patch.ppnEnabled !== undefined ? !!patch.ppnEnabled : cur.ppn_enabled;
  const ppnRate = patch.ppnRate !== undefined ? toNumber(patch.ppnRate, 'PPN', { min: 0, max: 100 }) : Number(cur.ppn_rate);
  const ppnLabel = patch.ppnLabel !== undefined ? (optionalString(patch.ppnLabel, { max: 20 }) || 'PPN') : cur.ppn_label;
  await run(
    'UPDATE app_config SET ppn_enabled = $1, ppn_rate = $2, ppn_label = $3, updated_at = now() WHERE id = 1',
    [ppnEnabled, ppnRate, ppnLabel],
  );
  return getConfig();
}

// Push the global default rate onto every warung's settings. Does NOT touch
// already-issued receipts (their totals are final by design).
export async function applyPpnToAll() {
  const cfg = await getConfig();
  const rate = cfg.ppnEnabled ? cfg.ppnRate : 0;
  const { rowCount } = await run('UPDATE settings SET pajak = $1, updated_at = now()', [rate]);
  return { updated: rowCount, pajak: rate };
}
