// Receipt math lives in one place so the API is the single source of truth for
// totals — the PRD calls out "Inaccurate Sales Calculations" as a key risk, so
// totals are always recomputed server-side and never trusted from the client.

// Round to whole rupiah (no fractional cents in IDR).
const round = (n) => Math.round(n);

export function computeTotals(items, taxRate) {
  const rate = Number.isFinite(taxRate) ? Math.max(0, Math.min(100, taxRate)) : 0;
  const subtotal = items.reduce((sum, it) => {
    const qty = Math.max(0, Math.trunc(Number(it.qty) || 0));
    const price = Math.max(0, round(Number(it.price) || 0));
    return sum + qty * price;
  }, 0);
  const taxAmount = round((subtotal * rate) / 100);
  const total = subtotal + taxAmount;
  return { subtotal, taxAmount, total };
}
