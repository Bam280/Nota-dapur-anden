import { Router } from 'express';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';
import { toNumber } from '../utils/validate.js';
import {
  listReceipts, getReceipt, getReceiptRow, serializeReceipt,
  createReceipt, updateReceipt, deleteReceipt,
} from '../services/receipts.js';
import { streamReceiptPdf } from '../services/pdf.js';
import { queryOne } from '../db/index.js';

const router = Router();
router.use(authRequired);

// Pull the user's default tax rate so new receipts inherit it when none is sent.
const defaultTax = async (userId) =>
  (await queryOne('SELECT pajak FROM settings WHERE user_id = $1', [userId]))?.pajak ?? 0;

// GET /receipts?search=&limit=&offset=
router.get('/', asyncHandler(async (req, res) => {
  const search = (req.query.search || '').toString().trim().slice(0, 100);
  const limit = req.query.limit ? toNumber(req.query.limit, 'limit', { min: 1, max: 200, integer: true }) : 50;
  const offset = req.query.offset ? toNumber(req.query.offset, 'offset', { min: 0, integer: true }) : 0;
  res.json(await listReceipts(req.user.id, { search, limit, offset }));
}));

// GET /receipts/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  res.json(await getReceipt(req.user.id, id));
}));

// GET /receipts/:id/pdf — streams a printable PDF of the receipt.
router.get('/:id/pdf', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  const { row, items } = await getReceiptRow(req.user.id, id);
  const settings = await queryOne('SELECT * FROM settings WHERE user_id = $1', [req.user.id]);
  await streamReceiptPdf(res, serializeReceipt(row, items), settings);
}));

// POST /receipts
router.post('/', asyncHandler(async (req, res) => {
  const receipt = await createReceipt(req.user.id, req.body, await defaultTax(req.user.id));
  res.status(201).json(receipt);
}));

// PUT /receipts/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  res.json(await updateReceipt(req.user.id, id, req.body, await defaultTax(req.user.id)));
}));

// DELETE /receipts/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  await deleteReceipt(req.user.id, id);
  res.json({ ok: true });
}));

export default router;
