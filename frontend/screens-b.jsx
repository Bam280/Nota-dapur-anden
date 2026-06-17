// screens-b.jsx — Buat Nota, Riwayat, Detail Nota, Pengaturan
const { useState: useStateB, useEffect: useEffectB, useMemo } = React;

const todayStr = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD (local)

// Turn a date-only string into an ISO instant: if it's today, stamp the real
// current time; otherwise noon, so the receipt lands on the right local day.
function dateToISO(dateStr) {
  if (dateStr === todayStr()) return new Date().toISOString();
  return new Date(dateStr + 'T12:00:00').toISOString();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ─────────────────────────────────────────────────────────────
// BUAT NOTA (Create receipt)
// ─────────────────────────────────────────────────────────────
function CreateScreen({ settings, onClose, onSaved, toast }) {
  const [cust, setCust] = useStateB('');
  const [date, setDate] = useStateB(todayStr());
  const [tax, setTax] = useStateB(settings?.pajak != null ? settings.pajak : SETTINGS.pajak);
  const [items, setItems] = useStateB([{ id: 1, name: '', qty: 1, price: 0 }]);
  const [picker, setPicker] = useStateB(false);
  const [menu, setMenu] = useStateB([]);
  const [busy, setBusy] = useStateB(false);

  useEffectB(() => { API.getMenu().then(setMenu).catch(() => setMenu([])); }, []);

  const subtotal = items.reduce((s, i) => s + i.qty * (i.price || 0), 0);
  const taxAmt = Math.round(subtotal * tax / 100);
  const total = subtotal + taxAmt;

  const setQty = (id, d) => setItems((xs) => xs.map((i) => i.id === id ? { ...i, qty: Math.max(1, i.qty + d) } : i));
  const setField = (id, k, v) => setItems((xs) => xs.map((i) => i.id === id ? { ...i, [k]: v } : i));
  const removeItem = (id) => setItems((xs) => (xs.length > 1 ? xs.filter((i) => i.id !== id) : xs));
  const addFromMenu = (name, price) => { setItems((xs) => [...xs, { id: Date.now(), name, qty: 1, price }]); setPicker(false); };
  const addBlank = () => setItems((xs) => [...xs, { id: Date.now(), name: '', qty: 1, price: 0 }]);

  const save = async () => {
    if (busy) return;
    const valid = items.filter((i) => i.name.trim() && i.qty > 0);
    if (valid.length === 0) { toast('!Tambahkan minimal satu item dengan nama'); return; }
    setBusy(true);
    try {
      const receipt = await API.createReceipt({
        customer: cust.trim(),
        issuedAt: dateToISO(date),
        taxRate: Number(tax) || 0,
        paymentMethod: 'Tunai',
        items: valid.map((i) => ({ name: i.name.trim(), qty: i.qty, price: i.price || 0 })),
      });
      onSaved(receipt);
    } catch (e) {
      toast('!' + (e.message || 'Gagal menyimpan nota'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scr">
      <TopBar title="Buat Nota Baru" sub="Isi detail transaksi" onBack={onClose} />
      <div className="scr-body da-scroll" style={{ paddingBottom: 120 }}>
        {/* Customer + date */}
        <div style={{ padding: '0 18px', display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12 }}>
          <div>
            <label className="label">Nama Pelanggan <span style={{ color: T.muted, fontWeight: 500 }}>(opsional)</span></label>
            <input className="input" placeholder="cth. Bu Siti" value={cust} onChange={(e) => setCust(e.target.value)} />
          </div>
          <div>
            <label className="label">Tanggal</label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {/* Items */}
        <div style={{ padding: '20px 18px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 15.5, fontWeight: 800, color: T.ink }}>Daftar Pesanan</div>
          <span style={{ fontSize: 12.5, color: T.muted, fontWeight: 600 }}>{items.length} item</span>
        </div>

        <div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((it) => (
            <div key={it.id} className="card" style={{ padding: 13 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <input className="input" placeholder="Nama menu" value={it.name} onChange={(e) => setField(it.id, 'name', e.target.value)}
                  style={{ flex: 1, padding: '11px 12px', fontSize: 14.5, fontWeight: 600 }} />
                <button className="tap" onClick={() => removeItem(it.id)} style={{ width: 42, height: 42, borderRadius: 12, flexShrink: 0,
                  border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="trash" size={18} color={T.orangeDeep} />
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 11 }}>
                {/* qty stepper */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 0, border: '1.5px solid var(--line-2)', borderRadius: 12, overflow: 'hidden' }}>
                  <button className="tap" onClick={() => setQty(it.id, -1)} style={{ width: 38, height: 40, border: 'none', background: 'var(--surface-2)', color: T.ink2, fontSize: 20, fontWeight: 700 }}>−</button>
                  <span className="num" style={{ width: 34, textAlign: 'center', fontSize: 15, fontWeight: 800, color: T.ink }}>{it.qty}</span>
                  <button className="tap" onClick={() => setQty(it.id, 1)} style={{ width: 38, height: 40, border: 'none', background: 'var(--surface-2)', color: T.green, fontSize: 20, fontWeight: 700 }}>+</button>
                </div>
                <div style={{ position: 'relative', flex: 1 }}>
                  <span style={{ position: 'absolute', left: 12, top: 12, fontSize: 13.5, color: T.muted, fontWeight: 600 }}>Rp</span>
                  <input className="input input-mono" inputMode="numeric" value={it.price ? it.price.toLocaleString('id-ID') : ''}
                    onChange={(e) => setField(it.id, 'price', Number(e.target.value.replace(/\D/g, '')) || 0)}
                    placeholder="0" style={{ padding: '11px 12px 11px 34px', fontSize: 14, textAlign: 'right' }} />
                </div>
                <div className="num" style={{ minWidth: 78, textAlign: 'right', fontSize: 14.5, fontWeight: 800, color: T.greenDeep }}>
                  {rupiahShort(it.qty * (it.price || 0))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* add buttons */}
        <div style={{ padding: '12px 18px 0', display: 'flex', gap: 10 }}>
          <button className="btn btn-sm" onClick={() => setPicker(true)} style={{ flex: 1, background: 'var(--green-soft)', color: T.greenDeep }}>
            <Icon name="plus" size={18} color={T.greenDeep} sw={2.4} /> Dari Menu
          </button>
          <button className="btn btn-sm btn-outline" onClick={addBlank} style={{ flex: 1 }}>
            <Icon name="edit" size={17} color={T.ink} /> Item Manual
          </button>
        </div>

        {/* Tax + summary */}
        <div style={{ padding: '20px 18px 0' }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: T.ink2, fontWeight: 600 }}>Subtotal</span>
              <span className="num" style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>{rupiah(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14, color: T.ink2, fontWeight: 600 }}>Pajak</span>
                <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid var(--line-2)', borderRadius: 9, overflow: 'hidden', height: 30 }}>
                  <input className="num" value={tax} onChange={(e) => setTax(Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0))}
                    style={{ width: 34, border: 'none', textAlign: 'center', fontSize: 13, fontWeight: 700, color: T.ink, outline: 'none', background: 'transparent' }} />
                  <span style={{ paddingRight: 8, fontSize: 13, color: T.muted, fontWeight: 700 }}>%</span>
                </div>
              </div>
              <span className="num" style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>{rupiah(taxAmt)}</span>
            </div>
            <hr className="dashed" style={{ margin: '4px 0 12px' }} />
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>Total</span>
              <span className="num" style={{ fontSize: 24, fontWeight: 800, color: T.greenDeep, letterSpacing: '-0.02em' }}>{rupiah(total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Save bar */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 18px calc(20px + env(safe-area-inset-bottom))',
        background: 'linear-gradient(180deg, rgba(251,244,234,0), var(--bg) 38%)' }}>
        <button className="btn btn-green btn-block" onClick={save} disabled={busy} style={{ fontSize: 17, padding: '17px', opacity: busy ? 0.7 : 1 }}>
          {busy ? <Spinner size={20} color="#fff" /> : (<><Icon name="check" size={20} color="#fff" sw={2.6} /> Simpan Nota · {rupiah(total)}</>)}
        </button>
      </div>

      {/* Menu picker sheet */}
      <Sheet open={picker} onClose={() => setPicker(false)}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: T.ink }}>Pilih dari Menu</div>
          <button className="tap" onClick={() => setPicker(false)} style={{ border: 'none', background: 'var(--bg-2)', width: 32, height: 32, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={18} color={T.ink2} />
          </button>
        </div>
        <div style={{ maxHeight: 340, overflowY: 'auto', margin: '0 -4px' }} className="da-scroll">
          {menu.length === 0 ? (
            <div style={{ padding: '30px 8px', textAlign: 'center', color: T.muted, fontSize: 13.5, fontWeight: 500 }}>
              Belum ada menu tersimpan.<br />Gunakan “Item Manual” untuk menambah.
            </div>
          ) : menu.map((m) => (
            <button key={m.id} className="tap" onClick={() => addFromMenu(m.name, m.price)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 8px', border: 'none', borderBottom: '1px solid var(--line)', background: 'transparent', textAlign: 'left' }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'var(--orange-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name="store" size={19} color={T.orangeDeep} sw={1.9} />
              </div>
              <span style={{ flex: 1, fontSize: 14.5, fontWeight: 600, color: T.ink }}>{m.name}</span>
              <span className="num" style={{ fontSize: 13.5, fontWeight: 700, color: T.greenDeep }}>{rupiah(m.price)}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// RIWAYAT (History)
// ─────────────────────────────────────────────────────────────
function HistoryScreen({ onOpenReceipt, toast }) {
  const [q, setQ] = useStateB('');
  const { data, loading, error, reload } = useAsync(() => API.listReceipts({ limit: 200 }), []);
  const all = data?.receipts || [];

  const list = all.filter((r) => !q || (r.cust + r.id).toLowerCase().includes(q.toLowerCase()));
  const groups = useMemo(() => {
    const g = {};
    list.forEach((r) => { (g[dayLabel(r.dateISO)] = g[dayLabel(r.dateISO)] || []).push(r); });
    return g;
  }, [list]);
  const totalShown = list.reduce((s, r) => s + totalOf(r), 0);

  return (
    <div className="scr">
      <div className="scr-body da-scroll" style={{ paddingBottom: 24 }}>
        <TopBar title="Riwayat Nota" sub={`${list.length} nota · ${rupiah(totalShown)}`} />
        {/* search */}
        <div style={{ padding: '0 18px 6px', position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg)' }}>
          <div style={{ position: 'relative' }}>
            <Icon name="search" size={19} color={T.muted} style={{ position: 'absolute', left: 14, top: 14 }} />
            <input className="input" placeholder="Cari nama atau no. nota…" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 44 }} />
          </div>
        </div>

        {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : (
          <>
            {Object.entries(groups).map(([label, rows]) => (
              <div key={label}>
                <div style={{ padding: '14px 18px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: T.ink2, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{label}</span>
                  <span className="num" style={{ fontSize: 12.5, color: T.muted, fontWeight: 600 }}>{rupiah(rows.reduce((s, r) => s + totalOf(r), 0))}</span>
                </div>
                <div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {rows.map((r) => <ReceiptRow key={r.dbId} r={r} onClick={() => onOpenReceipt(r)} />)}
                </div>
              </div>
            ))}

            {list.length === 0 && (
              <EmptyState icon={q ? 'search' : 'receipt'}
                title={q ? 'Tidak ditemukan' : 'Belum ada nota'}
                sub={q ? 'Coba kata kunci lain' : 'Tekan tombol + untuk membuat nota'} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// DETAIL NOTA (+ export / share / delete)
// ─────────────────────────────────────────────────────────────
function DetailScreen({ r, settings, onBack, onDeleted, toast }) {
  const [busy, setBusy] = useStateB('');
  const s = settings || SETTINGS;
  const d = new Date(r.dateISO);
  const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const sub = subtotalOf(r), taxA = taxOf(r), tot = totalOf(r);

  const downloadPdf = async () => {
    if (busy) return; setBusy('pdf');
    try { downloadBlob(await API.pdfBlob(r.dbId), r.id + '.pdf'); toast('PDF diunduh'); }
    catch (e) { toast('!' + e.message); } finally { setBusy(''); }
  };

  const share = async () => {
    if (busy) return; setBusy('share');
    try {
      const blob = await API.pdfBlob(r.dbId);
      const file = new File([blob], r.id + '.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: r.id, text: `Nota ${s.nama} · ${rupiah(tot)}` });
      } else {
        downloadBlob(blob, r.id + '.pdf');
        toast('Berbagi tak didukung — PDF diunduh');
      }
    } catch (e) { if (e.name !== 'AbortError') toast('!' + e.message); } finally { setBusy(''); }
  };

  const del = async () => {
    if (busy) return;
    if (!window.confirm('Hapus nota ini? Tindakan ini tidak bisa dibatalkan.')) return;
    setBusy('del');
    try { await API.deleteReceipt(r.dbId); onDeleted(); }
    catch (e) { toast('!' + e.message); setBusy(''); }
  };

  return (
    <div className="scr">
      <TopBar title="Detail Nota" sub={r.id} onBack={onBack} right={
        <button className="tap" onClick={del} style={{ width: 40, height: 40, borderRadius: 13, border: '1px solid var(--line)',
          background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <Icon name="trash" size={19} color={T.orangeDeep} />
        </button>} />

      <div className="scr-body da-scroll" style={{ paddingBottom: 130 }}>
        <div style={{ padding: '4px 20px 0' }}>
          {/* Receipt paper */}
          <div className="paper fade-up">
            <div style={{ textAlign: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                <div className="avatar-ring" style={{ width: 54, height: 54, borderRadius: 16, overflow: 'hidden' }}>
                  <img src={s.logoUrl || 'assets/logo.png'} alt="" style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
                </div>
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: T.ink, letterSpacing: '-0.01em' }}>{s.nama}</div>
              <div style={{ fontSize: 11.5, color: T.muted, fontWeight: 500, marginTop: 3, lineHeight: 1.5 }}>
                {s.alamat}{s.telp ? <><br />{s.telp}</> : null}
              </div>
            </div>
            <hr className="dashed" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: T.ink2, fontWeight: 500, padding: '12px 0' }}>
              <div>
                <div style={{ color: T.muted }}>No. Nota</div>
                <div className="num" style={{ fontWeight: 700, color: T.ink, marginTop: 2 }}>{r.id}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: T.muted }}>Tanggal</div>
                <div style={{ fontWeight: 700, color: T.ink, marginTop: 2 }}>{dateStr} · {timeStr}</div>
              </div>
            </div>
            {r.cust && (
              <div style={{ fontSize: 12, color: T.ink2, fontWeight: 500, paddingBottom: 12 }}>
                <span style={{ color: T.muted }}>Pelanggan: </span><span style={{ fontWeight: 700, color: T.ink }}>{r.cust}</span>
              </div>
            )}
            <hr className="dashed" />

            {/* items */}
            <div style={{ padding: '12px 0', display: 'flex', flexDirection: 'column', gap: 11 }}>
              {r.items.map((it, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: T.ink }}>{it.name}</div>
                    <div className="num" style={{ fontSize: 11.5, color: T.muted, fontWeight: 500, marginTop: 1 }}>{it.qty} × {rupiah(it.price)}</div>
                  </div>
                  <div className="num" style={{ fontSize: 13.5, fontWeight: 700, color: T.ink }}>{rupiah(it.qty * it.price)}</div>
                </div>
              ))}
            </div>
            <hr className="dashed" />

            {/* totals */}
            <div style={{ padding: '12px 0 4px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Row label="Subtotal" val={rupiah(sub)} />
              <Row label={`Pajak (${r.taxRate}%)`} val={rupiah(taxA)} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>TOTAL</span>
                <span className="num" style={{ fontSize: 22, fontWeight: 800, color: T.greenDeep, letterSpacing: '-0.02em' }}>{rupiah(tot)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
              <Pill tone="green"><Icon name="checkCircle" size={13} color={T.greenDeep} /> Lunas · {r.paid}</Pill>
              <span style={{ fontSize: 11, color: T.muted, fontWeight: 600 }}>Terima kasih 🙏</span>
            </div>
          </div>
          <div className="paper-zig" />
        </div>
      </div>

      {/* Action bar */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 18px calc(20px + env(safe-area-inset-bottom))',
        background: 'linear-gradient(180deg, rgba(251,244,234,0), var(--bg) 36%)', display: 'flex', gap: 10 }}>
        <button className="btn btn-outline" onClick={downloadPdf} disabled={!!busy} style={{ flex: 1 }}>
          {busy === 'pdf' ? <Spinner size={18} /> : (<><Icon name="pdf" size={19} color={T.orangeDeep} /> PDF</>)}
        </button>
        <button className="btn btn-green" onClick={share} disabled={!!busy} style={{ flex: 1.3 }}>
          {busy === 'share' ? <Spinner size={18} color="#fff" /> : (<><Icon name="share" size={19} color="#fff" /> Bagikan</>)}
        </button>
      </div>
    </div>
  );
}

function Row({ label, val }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 13, color: T.ink2, fontWeight: 500 }}>{label}</span>
      <span className="num" style={{ fontSize: 13, color: T.ink, fontWeight: 700 }}>{val}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PENGATURAN (Settings)
// ─────────────────────────────────────────────────────────────
function SettingsScreen({ settings, user, toast, onSaved, onLogout }) {
  const s = settings || SETTINGS;
  const [nama, setNama] = useStateB(s.nama || '');
  const [alamat, setAlamat] = useStateB(s.alamat || '');
  const [telp, setTelp] = useStateB(s.telp || '');
  const [pajak, setPajak] = useStateB(String(s.pajak != null ? s.pajak : 0));
  const [mata, setMata] = useStateB(s.mata || 'Rp');
  const [busy, setBusy] = useStateB(false);
  const [logoUrl, setLogoUrl] = useStateB(s.logoUrl || null);
  const fileRef = React.useRef(null);

  const save = async () => {
    if (busy) return; setBusy(true);
    try {
      await API.updateSettings({ nama: nama.trim(), alamat: alamat.trim(), telp: telp.trim(), pajak: Number(pajak) || 0, mata: mata.trim() || 'Rp' });
      toast('Pengaturan disimpan'); onSaved && onSaved();
    } catch (e) { toast('!' + e.message); } finally { setBusy(false); }
  };

  const pickLogo = () => fileRef.current && fileRef.current.click();
  const onLogo = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try { const updated = await API.uploadLogo(file); setLogoUrl(updated.logoUrl); toast('Logo diperbarui'); onSaved && onSaved(); }
    catch (err) { toast('!' + err.message); }
    finally { e.target.value = ''; }
  };

  return (
    <div className="scr">
      <div className="scr-body da-scroll" style={{ paddingBottom: 36 }}>
        <TopBar title="Pengaturan" sub="Informasi warung & nota" />

        {/* Logo + brand */}
        <div style={{ padding: '0 18px 4px' }}>
          <div className="card" style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 15 }}>
            <div style={{ position: 'relative' }}>
              <div className="avatar-ring" style={{ width: 64, height: 64, borderRadius: 20, overflow: 'hidden' }}>
                <img src={logoUrl || 'assets/logo.png'} alt="" style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
              </div>
              <button className="tap" onClick={pickLogo} style={{ position: 'absolute', bottom: -4, right: -4, width: 26, height: 26, borderRadius: 9,
                background: T.gradWarm, border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="edit" size={13} color="#fff" sw={2.4} />
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogo} style={{ display: 'none' }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nama || 'Warung Saya'}</div>
              <div style={{ fontSize: 12.5, color: T.muted, fontWeight: 500, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.email}</div>
            </div>
          </div>
        </div>

        {/* Profile fields */}
        <SectionLabel>Profil Warung</SectionLabel>
        <div style={{ padding: '0 18px' }}>
          <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Nama Warung" icon="store" value={nama} onChange={setNama} />
            <Field label="Alamat" icon="pin" value={alamat} onChange={setAlamat} />
            <Field label="No. Telepon" icon="phone" value={telp} onChange={setTelp} />
          </div>
        </div>

        {/* Receipt config */}
        <SectionLabel>Pengaturan Nota</SectionLabel>
        <div style={{ padding: '0 18px' }}>
          <div className="card" style={{ padding: 16, display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label className="label"><Icon name="percent" size={14} color={T.muted} style={{ verticalAlign: -2, marginRight: 4 }} />Pajak Default</label>
              <div style={{ position: 'relative' }}>
                <input className="input num" value={pajak} onChange={(e) => setPajak(e.target.value.replace(/\D/g, ''))} style={{ paddingRight: 32 }} />
                <span style={{ position: 'absolute', right: 14, top: 14, color: T.muted, fontWeight: 700 }}>%</span>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label className="label"><Icon name="cash" size={14} color={T.muted} style={{ verticalAlign: -2, marginRight: 4 }} />Mata Uang</label>
              <input className="input" value={mata} onChange={(e) => setMata(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Save */}
        <div style={{ padding: '18px 18px 0' }}>
          <button className="btn btn-green btn-block" onClick={save} disabled={busy} style={{ opacity: busy ? 0.7 : 1 }}>
            {busy ? <Spinner size={19} color="#fff" /> : (<><Icon name="check" size={19} color="#fff" sw={2.6} /> Simpan Perubahan</>)}
          </button>
        </div>

        {/* Misc list */}
        <SectionLabel>Lainnya</SectionLabel>
        <div style={{ padding: '0 18px' }}>
          <div className="card" style={{ padding: '4px 16px' }}>
            <MiscRow icon="bell" label="Notifikasi" onClick={() => toast('Pengaturan notifikasi segera hadir')} />
            <MiscRow icon="sparkle" label="Tingkatkan ke Premium" tone="orange" onClick={() => toast('Paket Premium segera hadir')} />
            <MiscRow icon="user" label="Bantuan & Dukungan" onClick={() => toast('Pusat bantuan segera hadir')} last />
          </div>
        </div>

        <div style={{ padding: '16px 18px 0' }}>
          <button className="btn btn-block" onClick={onLogout} style={{ background: 'var(--orange-soft)', color: T.orangeDeep }}>
            <Icon name="logout" size={19} color={T.orangeDeep} /> Keluar
          </button>
          <div style={{ textAlign: 'center', fontSize: 11.5, color: T.muted, fontWeight: 500, marginTop: 16 }}>Dapoer Anden · Versi 1.0.0</div>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ children }) {
  return <div style={{ padding: '20px 22px 8px', fontSize: 12.5, fontWeight: 800, color: T.ink2, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{children}</div>;
}
function Field({ label, icon, value, onChange }) {
  return (
    <div>
      <label className="label"><Icon name={icon} size={14} color={T.muted} style={{ verticalAlign: -2, marginRight: 5 }} />{label}</label>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function MiscRow({ icon, label, tone, onClick, last }) {
  const bg = tone === 'orange' ? 'var(--orange-soft)' : 'var(--green-soft)';
  const fg = tone === 'orange' ? T.orangeDeep : T.greenDeep;
  return (
    <button className="tap" onClick={onClick} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 13, padding: '13px 0',
      border: 'none', borderBottom: last ? 'none' : '1px solid var(--line)', background: 'transparent', textAlign: 'left' }}>
      <div style={{ width: 36, height: 36, borderRadius: 11, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={fg} sw={2} />
      </div>
      <span style={{ flex: 1, fontSize: 14.5, fontWeight: 600, color: T.ink }}>{label}</span>
      <Icon name="chevR" size={18} color={T.muted} />
    </button>
  );
}

Object.assign(window, { CreateScreen, HistoryScreen, DetailScreen, SettingsScreen });
