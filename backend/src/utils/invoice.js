// Per-user sequential invoice numbers in the format the frontend already uses:
// INV-DDMM-NNNN  (e.g. INV-2606-0098). The running sequence is allocated
// atomically from settings.next_seq inside the receipt-create transaction.

export function formatInvoiceNo(seq, issuedAt) {
  const d = new Date(issuedAt);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const num = String(seq).padStart(4, '0');
  return `INV-${dd}${mm}-${num}`;
}
