// Sales aggregation for the Beranda (dashboard) and Laporan (report) screens.
// All "today / this month / this year" boundaries are computed in the user's
// local timezone (default WIB, UTC+7) so an Indonesian warung's "hari ini"
// matches the wall clock rather than UTC.
import { queryOne, query } from '../db/index.js';

export const WIB_OFFSET = 7 * 60; // minutes east of UTC
export const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

// Returns the local wall-clock Y/M/D plus `mk`, which builds the UTC instant of
// a local midnight (overflow in m/d handled by Date.UTC, e.g. day -1, month +1).
export function localBoundaries(tzOffsetMin, now = new Date()) {
  const off = tzOffsetMin * 60000;
  const local = new Date(now.getTime() + off);
  const Y = local.getUTCFullYear();
  const M = local.getUTCMonth();
  const D = local.getUTCDate();
  const mk = (y, m, d) => new Date(Date.UTC(y, m, d) - off);
  return { Y, M, D, mk };
}

async function sumRange(userId, startISO, endISO) {
  const row = await queryOne(
    `SELECT COALESCE(SUM(total), 0)::bigint AS sum, COUNT(*)::int AS count
       FROM receipts WHERE user_id = $1 AND issued_at >= $2 AND issued_at < $3`,
    [userId, startISO, endISO],
  );
  return { sum: Number(row.sum), count: row.count };
}

const trend = (curr, prev) => {
  if (prev > 0) return Math.round(((curr - prev) / prev) * 100);
  return curr > 0 ? 100 : 0;
};

export async function getDashboard(userId, tzOffsetMin = WIB_OFFSET) {
  const { Y, M, D, mk } = localBoundaries(tzOffsetMin);
  const iso = (d) => d.toISOString();

  const today = await sumRange(userId, iso(mk(Y, M, D)), iso(mk(Y, M, D + 1)));
  const yesterday = await sumRange(userId, iso(mk(Y, M, D - 1)), iso(mk(Y, M, D)));
  const month = await sumRange(userId, iso(mk(Y, M, 1)), iso(mk(Y, M + 1, 1)));
  const prevMonth = await sumRange(userId, iso(mk(Y, M - 1, 1)), iso(mk(Y, M, 1)));
  const year = await sumRange(userId, iso(mk(Y, 0, 1)), iso(mk(Y + 1, 0, 1)));
  const prevYear = await sumRange(userId, iso(mk(Y - 1, 0, 1)), iso(mk(Y, 0, 1)));

  // Last 7 days ending today (today is the final bar), labelled by weekday.
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const start = mk(Y, M, D - i);
    const end = mk(Y, M, D - i + 1);
    const { sum } = await sumRange(userId, iso(start), iso(end));
    const localDay = new Date(start.getTime() + tzOffsetMin * 60000).getUTCDay();
    week.push({ d: DAY_LABELS[localDay], date: iso(start).slice(0, 10), v: sum });
  }

  return {
    today: { total: today.sum, count: today.count, trend: trend(today.sum, yesterday.sum) },
    month: { total: month.sum, count: month.count, trend: trend(month.sum, prevMonth.sum) },
    year: { total: year.sum, count: year.count, trend: trend(year.sum, prevYear.sum) },
    week,
  };
}

// Detailed report for the Laporan screen, scoped to a period: day|week|month|year.
export async function getReport(userId, period = 'month', tzOffsetMin = WIB_OFFSET) {
  const { Y, M, D, mk } = localBoundaries(tzOffsetMin);
  const iso = (d) => d.toISOString();

  let start, end;
  if (period === 'day') { start = mk(Y, M, D); end = mk(Y, M, D + 1); }
  else if (period === 'week') { start = mk(Y, M, D - 6); end = mk(Y, M, D + 1); }
  else if (period === 'year') { start = mk(Y, 0, 1); end = mk(Y + 1, 0, 1); }
  else { period = 'month'; start = mk(Y, M, 1); end = mk(Y, M + 1, 1); }

  const totals = await sumRange(userId, iso(start), iso(end));
  const customers = (await queryOne(
    `SELECT COUNT(DISTINCT customer)::int AS n FROM receipts
       WHERE user_id = $1 AND issued_at >= $2 AND issued_at < $3 AND customer <> ''`,
    [userId, iso(start), iso(end)],
  )).n;

  const topItems = await query(
    `SELECT ri.name AS name,
            SUM(ri.qty)::int AS qty,
            SUM(ri.qty * ri.price)::bigint AS rev
       FROM receipt_items ri
       JOIN receipts r ON r.id = ri.receipt_id
      WHERE r.user_id = $1 AND r.issued_at >= $2 AND r.issued_at < $3
      GROUP BY ri.name
      ORDER BY rev DESC
      LIMIT 5`,
    [userId, iso(start), iso(end)],
  );

  return {
    period,
    range: { start: iso(start), end: iso(end) },
    totalSales: totals.sum,
    receiptCount: totals.count,
    avgPerReceipt: totals.count ? Math.round(totals.sum / totals.count) : 0,
    customers,
    topItems: topItems.map((t) => ({ name: t.name, qty: t.qty, rev: Number(t.rev) })),
  };
}
