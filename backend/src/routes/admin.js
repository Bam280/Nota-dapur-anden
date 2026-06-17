import { Router } from 'express';
import { adminRequired } from '../middleware/auth.js';
import { asyncHandler, badRequest, forbidden } from '../utils/errors.js';
import { toNumber } from '../utils/validate.js';
import {
  getOverview, listUsers, getUser, createUser, updateUser, setUserPassword, deleteUser,
  listAdminReceipts, listReceiptMonths, getConfig, updateConfig, applyPpnToAll,
} from '../services/admin.js';

const router = Router();
router.use(adminRequired);

const tzFrom = (req) => {
  const v = Number(req.query.tz);
  return Number.isFinite(v) ? v : undefined;
};
const idFrom = (req) => toNumber(req.params.id, 'id', { min: 1, integer: true });

// GET /admin/overview — platform-wide KPIs, 7-day trend, top warungs, recent nota.
router.get('/overview', asyncHandler(async (req, res) => {
  res.json(await getOverview(tzFrom(req)));
}));

// ── Users ──
router.get('/users', asyncHandler(async (req, res) => {
  const search = (req.query.search || '').toString().trim().slice(0, 100);
  const sort = (req.query.sort || 'sales').toString();
  res.json({ users: await listUsers({ search, sort }) });
}));

router.post('/users', asyncHandler(async (req, res) => {
  const { email, password, namaWarung, isAdmin } = req.body || {};
  res.status(201).json(await createUser({ email, password, namaWarung, isAdmin }));
}));

router.get('/users/:id', asyncHandler(async (req, res) => {
  res.json(await getUser(idFrom(req)));
}));

router.patch('/users/:id', asyncHandler(async (req, res) => {
  const id = idFrom(req);
  // Guard against locking yourself out of the admin panel.
  if (id === Number(req.user.id) && req.body?.isAdmin === false) {
    throw forbidden('Tidak bisa mencabut akses admin diri sendiri');
  }
  res.json(await updateUser(id, req.body || {}));
}));

router.post('/users/:id/password', asyncHandler(async (req, res) => {
  await setUserPassword(idFrom(req), (req.body && req.body.password) || '');
  res.json({ ok: true });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  const id = idFrom(req);
  if (id === Number(req.user.id)) throw forbidden('Tidak bisa menghapus akun sendiri');
  await deleteUser(id);
  res.json({ ok: true });
}));

// ── Receipts (platform-wide, monthly) ──
router.get('/receipts', asyncHandler(async (req, res) => {
  const month = (req.query.month || '').toString().trim() || undefined;
  const userId = req.query.userId ? toNumber(req.query.userId, 'userId', { min: 1, integer: true }) : undefined;
  const search = (req.query.search || '').toString().trim().slice(0, 100);
  const limit = req.query.limit ? toNumber(req.query.limit, 'limit', { min: 1, max: 500, integer: true }) : 100;
  const offset = req.query.offset ? toNumber(req.query.offset, 'offset', { min: 0, integer: true }) : 0;
  res.json(await listAdminReceipts({ month, userId, search, limit, offset, tzOffsetMin: tzFrom(req) }));
}));

router.get('/receipts/months', asyncHandler(async (req, res) => {
  res.json({ months: await listReceiptMonths(tzFrom(req)) });
}));

// ── Global PPN / app config ──
router.get('/config', asyncHandler(async (_req, res) => {
  res.json(await getConfig());
}));

router.put('/config', asyncHandler(async (req, res) => {
  if (!req.body || typeof req.body !== 'object') throw badRequest('Body tidak valid');
  res.json(await updateConfig(req.body));
}));

router.post('/config/apply-ppn', asyncHandler(async (_req, res) => {
  res.json(await applyPpnToAll());
}));

export default router;
