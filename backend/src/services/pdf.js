// Server-side PDF generation for a receipt (PRD §5 "Export to PDF").
// Image export + native sharing are handled client-side via canvas / the Web
// Share API, matching how the UI is already wired.
import PDFDocument from 'pdfkit';
import { storage } from './storage.js';

const fmt = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(n));

const formatDateTime = (iso) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  return `${date} · ${time}`;
};

const GREEN = '#14693A';
const INK = '#2A1A10';
const MUTED = '#978472';

// Streams a finished receipt PDF to `res`. `receipt` is a serialized receipt,
// `settings` is the warung profile row.
export async function streamReceiptPdf(res, receipt, settings) {
  const W = 320; // narrow, receipt-like page
  const margin = 28;
  const doc = new PDFDocument({ size: [W, 800], margins: { top: margin, bottom: margin, left: margin, right: margin }, bufferPages: true });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${receipt.invoiceNo}.pdf"`);
  doc.pipe(res);

  const innerW = W - margin * 2;
  const left = margin;
  const right = W - margin;

  // ── Header: logo + warung identity ──
  if (settings?.logo_path) {
    const logo = await storage.read(settings.logo_path).catch(() => null);
    if (logo) {
      try {
        doc.image(logo.buffer, W / 2 - 22, doc.y, { width: 44, height: 44 });
        doc.moveDown(0.3);
        doc.y += 44;
      } catch { /* ignore broken image */ }
    }
  }
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(16).text(settings?.nama || 'Warung', left, doc.y, { width: innerW, align: 'center' });
  doc.font('Helvetica').fontSize(8).fillColor(MUTED);
  if (settings?.alamat) doc.text(settings.alamat, { width: innerW, align: 'center' });
  if (settings?.telp) doc.text(settings.telp, { width: innerW, align: 'center' });
  doc.moveDown(0.6);

  dashed(doc, left, right);

  // ── Meta: invoice no / date / customer ──
  doc.moveDown(0.6);
  metaRow(doc, left, right, 'No. Nota', receipt.invoiceNo);
  metaRow(doc, left, right, 'Tanggal', formatDateTime(receipt.issuedAt));
  if (receipt.customer) metaRow(doc, left, right, 'Pelanggan', receipt.customer);
  doc.moveDown(0.5);

  dashed(doc, left, right);
  doc.moveDown(0.6);

  // ── Items ──
  doc.font('Helvetica');
  for (const it of receipt.items) {
    const y = doc.y;
    doc.fillColor(INK).fontSize(9.5).text(it.name, left, y, { width: innerW - 70 });
    doc.fillColor(INK).fontSize(9.5).text(fmt(it.lineTotal), right - 70, y, { width: 70, align: 'right' });
    doc.fillColor(MUTED).fontSize(8).text(`${it.qty} × ${fmt(it.price)}`, left, doc.y, { width: innerW });
    doc.moveDown(0.4);
  }

  dashed(doc, left, right);
  doc.moveDown(0.5);

  // ── Totals ──
  totalRow(doc, left, right, 'Subtotal', fmt(receipt.subtotal));
  totalRow(doc, left, right, `Pajak (${receipt.taxRate}%)`, fmt(receipt.taxAmount));
  doc.moveDown(0.2);
  const ty = doc.y;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text('TOTAL', left, ty);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(GREEN).text(fmt(receipt.total), right - 110, ty, { width: 110, align: 'right' });
  doc.moveDown(1);

  dashed(doc, left, right);
  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(8.5).fillColor(MUTED)
    .text(`Lunas · ${receipt.paymentMethod}`, left, doc.y, { width: innerW, align: 'center' });
  doc.text('Terima kasih atas kunjungan Anda 🙏', { width: innerW, align: 'center' });

  doc.end();
}

function dashed(doc, left, right) {
  doc.save().strokeColor('#E7D8C7').lineWidth(1).dash(2, { space: 2 })
    .moveTo(left, doc.y).lineTo(right, doc.y).stroke().undash().restore();
}

function metaRow(doc, left, right, label, value) {
  const y = doc.y;
  doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(label, left, y, { width: 80 });
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(INK)
    .text(value, left + 80, y, { width: right - left - 80, align: 'right' });
  doc.moveDown(0.3);
}

function totalRow(doc, left, right, label, value) {
  const y = doc.y;
  doc.font('Helvetica').fontSize(9.5).fillColor('#5C4636').text(label, left, y);
  doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(value, right - 110, y, { width: 110, align: 'right' });
  doc.moveDown(0.45);
}
