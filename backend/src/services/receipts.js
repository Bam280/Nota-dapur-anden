// Shared receipt persistence + serialization, reused by the receipts routes,
// the PDF export, and the seed script.
import { queryOne, query, run, withTransaction } from '../db/index.js';
import { computeTotals } from '../utils/money.js';
import { formatInvoiceNo } from '../utils/invoice.js';
import { badRequest, notFound } from '../utils/errors.js';
import { requireString, optionalString, toNumber } from '../utils/validate.js';

// Normalize + validate the line items coming from the client.
function parseItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Nota harus memiliki minimal satu item');
  }
  if (rawItems.length > 200) throw badRequest('Terlalu banyak item dalam satu nota');
  return rawItems.map((it, i) => ({
    name: requireString(it.name, `Nama item #${i + 1}`, { max: 200 }),
    qty: toNumber(it.qty, `Jumlah item #${i + 1}`, { min: 1, max: 100000, integer: true }),
    price: toNumber(it.price, `Harga item #${i + 1}`, { min: 0, max: 1_000_000_000, integer: true }),
    position: i,
  }));
}

// Build the validated, total-computed payload from a request body. Pure — no DB.
function buildReceiptData(body, defaultTaxRate = 0) {
  const items = parseItems(body.items);
  const taxRate = body.taxRate === undefined || body.taxRate === null
    ? defaultTaxRate
    : toNumber(body.taxRate, 'Pajak', { min: 0, max: 100 });
  const customer = optionalString(body.customer ?? body.cust, { max: 200 });
  const paymentMethod = optionalString(body.paymentMethod ?? body.paid, { max: 40 }) || 'Tunai';

  // issuedAt: accept a date or datetime; default to now.
  const raw = body.issuedAt ?? body.dateISO ?? body.date;
  const parsed = raw ? new Date(raw) : new Date();
  if (Number.isNaN(parsed.getTime())) throw badRequest('Tanggal tidak valid');
  const issuedAt = parsed.toISOString();

  const totals = computeTotals(items, taxRate);
  return { items, taxRate, customer, paymentMethod, issuedAt, ...totals };
}

export function serializeReceipt(row, items) {
  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    customer: row.customer,
    issuedAt: row.issued_at instanceof Date ? row.issued_at.toISOString() : row.issued_at,
    paymentMethod: row.payment_method,
    taxRate: Number(row.tax_rate),
    subtotal: row.subtotal,
    taxAmount: row.tax_amount,
    total: row.total,
    items: items.map((it) => ({
      id: it.id,
      name: it.name,
      qty: it.qty,
      price: it.price,
      lineTotal: it.qty * it.price,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getReceiptRow(userId, id) {
  const row = await queryOne('SELECT * FROM receipts WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!row) throw notFound('Nota tidak ditemukan');
  const items = await query(
    'SELECT * FROM receipt_items WHERE receipt_id = $1 ORDER BY position ASC, id ASC',
    [row.id],
  );
  return { row, items };
}

export async function getReceipt(userId, id) {
  const { row, items } = await getReceiptRow(userId, id);
  return serializeReceipt(row, items);
}

export async function listReceipts(userId, { search = '', limit = 50, offset = 0 } = {}) {
  const params = [userId];
  let where = 'WHERE user_id = $1';
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (customer ILIKE $${params.length} OR invoice_no ILIKE $${params.length})`;
  }
  const total = (await queryOne(`SELECT COUNT(*)::int AS n FROM receipts ${where}`, params)).n;

  const limitIdx = params.push(limit);
  const offsetIdx = params.push(offset);
  const rows = await query(
    `SELECT * FROM receipts ${where} ORDER BY issued_at DESC, id DESC LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params,
  );

  // Attach items in one extra query to avoid N+1.
  const ids = rows.map((r) => r.id);
  const itemsByReceipt = {};
  if (ids.length) {
    const allItems = await query(
      'SELECT * FROM receipt_items WHERE receipt_id = ANY($1) ORDER BY position ASC, id ASC',
      [ids],
    );
    for (const it of allItems) (itemsByReceipt[it.receipt_id] ||= []).push(it);
  }
  return {
    total,
    limit,
    offset,
    receipts: rows.map((r) => serializeReceipt(r, itemsByReceipt[r.id] || [])),
  };
}

export async function createReceipt(userId, body, defaultTaxRate = 0) {
  const data = buildReceiptData(body, defaultTaxRate);
  const id = await withTransaction(async (client) => {
    // Atomically allocate the next per-user sequence (row-locked UPDATE).
    const { rows: seqRows } = await client.query(
      'UPDATE settings SET next_seq = next_seq + 1 WHERE user_id = $1 RETURNING next_seq - 1 AS seq',
      [userId],
    );
    if (!seqRows.length) throw notFound('Pengaturan pengguna tidak ditemukan');
    const seq = Number(seqRows[0].seq);
    const invoiceNo = body.invoiceNo || formatInvoiceNo(seq, data.issuedAt);

    const { rows } = await client.query(
      `INSERT INTO receipts
         (user_id, invoice_no, seq, customer, issued_at, payment_method,
          tax_rate, subtotal, tax_amount, total)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [userId, invoiceNo, seq, data.customer, data.issuedAt, data.paymentMethod,
        data.taxRate, data.subtotal, data.taxAmount, data.total],
    );
    await insertItems(client, rows[0].id, data.items);
    return rows[0].id;
  });
  return getReceipt(userId, id);
}

export async function updateReceipt(userId, id, body, defaultTaxRate = 0) {
  const existing = await queryOne('SELECT id FROM receipts WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!existing) throw notFound('Nota tidak ditemukan');
  const data = buildReceiptData(body, defaultTaxRate);
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE receipts SET
         customer = $1, issued_at = $2, payment_method = $3, tax_rate = $4,
         subtotal = $5, tax_amount = $6, total = $7, updated_at = now()
       WHERE id = $8 AND user_id = $9`,
      [data.customer, data.issuedAt, data.paymentMethod, data.taxRate,
        data.subtotal, data.taxAmount, data.total, id, userId],
    );
    await client.query('DELETE FROM receipt_items WHERE receipt_id = $1', [id]);
    await insertItems(client, id, data.items);
  });
  return getReceipt(userId, id);
}

export async function deleteReceipt(userId, id) {
  const { rowCount } = await run('DELETE FROM receipts WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rowCount) throw notFound('Nota tidak ditemukan');
}

async function insertItems(client, receiptId, items) {
  for (const it of items) {
    await client.query(
      'INSERT INTO receipt_items (receipt_id, name, qty, price, position) VALUES ($1, $2, $3, $4, $5)',
      [receiptId, it.name, it.qty, it.price, it.position],
    );
  }
}
