import { Router } from 'express';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler, notFound, conflict } from '../utils/errors.js';
import { queryOne, query, run } from '../db/index.js';
import { requireString, toNumber } from '../utils/validate.js';

const router = Router();
router.use(authRequired);

const serialize = (r) => ({ id: r.id, name: r.name, price: r.price });

// GET /menu — the reusable item list powering the "Dari Menu" picker.
router.get('/', asyncHandler(async (req, res) => {
  const items = await query('SELECT * FROM menu_items WHERE user_id = $1 ORDER BY name ASC', [req.user.id]);
  res.json({ items: items.map(serialize) });
}));

// POST /menu
router.post('/', asyncHandler(async (req, res) => {
  const name = requireString(req.body.name, 'Nama menu', { max: 200 });
  const price = toNumber(req.body.price, 'Harga', { min: 0, max: 1_000_000_000, integer: true });
  if (await queryOne('SELECT id FROM menu_items WHERE user_id = $1 AND name = $2', [req.user.id, name])) {
    throw conflict('Menu dengan nama ini sudah ada');
  }
  const { rows } = await run(
    'INSERT INTO menu_items (user_id, name, price) VALUES ($1, $2, $3) RETURNING *',
    [req.user.id, name, price],
  );
  res.status(201).json(serialize(rows[0]));
}));

// PUT /menu/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  const existing = await queryOne('SELECT * FROM menu_items WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!existing) throw notFound('Menu tidak ditemukan');
  const name = req.body.name !== undefined ? requireString(req.body.name, 'Nama menu', { max: 200 }) : existing.name;
  const price = req.body.price !== undefined ? toNumber(req.body.price, 'Harga', { min: 0, max: 1_000_000_000, integer: true }) : existing.price;
  const { rows } = await run('UPDATE menu_items SET name = $1, price = $2 WHERE id = $3 RETURNING *', [name, price, id]);
  res.json(serialize(rows[0]));
}));

// DELETE /menu/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = toNumber(req.params.id, 'id', { min: 1, integer: true });
  const { rowCount } = await run('DELETE FROM menu_items WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!rowCount) throw notFound('Menu tidak ditemukan');
  res.json({ ok: true });
}));

export default router;
