import { Router } from 'express';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';
import { getDashboard, getReport } from '../services/dashboard.js';

const router = Router();
router.use(authRequired);

// Optional ?tz=<minutes east of UTC>; defaults to WIB (420) inside the service.
const tzFrom = (req) => {
  const v = Number(req.query.tz);
  return Number.isFinite(v) ? v : undefined;
};

// GET /dashboard — today/month/year totals + 7-day series.
router.get('/', asyncHandler(async (req, res) => {
  res.json(await getDashboard(req.user.id, tzFrom(req)));
}));

// GET /dashboard/report?period=day|week|month|year
router.get('/report', asyncHandler(async (req, res) => {
  const period = (req.query.period || 'month').toString();
  res.json(await getReport(req.user.id, period, tzFrom(req)));
}));

export default router;
