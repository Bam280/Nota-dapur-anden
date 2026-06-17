// admin.jsx — Dapoer Anden desktop admin panel (platform owner).
// Zero-build React (Babel standalone). Talks to the backend via window.API.admin.
const { useState, useEffect, useCallback, useRef, createContext, useContext } = React;

/* ── Formatting helpers ─────────────────────────────────────── */
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const rupiah = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const rupiahShort = (n) => {
  n = Number(n) || 0;
  if (n >= 1e9) return 'Rp ' + (n / 1e9).toFixed(n % 1e9 === 0 ? 0 : 1) + 'M';
  if (n >= 1e6) return 'Rp ' + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'jt';
  if (n >= 1e3) return 'Rp ' + Math.round(n / 1e3) + 'rb';
  return rupiah(n);
};
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDateTime = (iso) => iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const monthLabel = (ym) => { const [y, m] = (ym || '').split('-'); return m ? `${MONTHS[+m - 1]} ${y}` : ym; };
const initials = (s) => (s || '?').trim().charAt(0).toUpperCase();

/* ── Icons (stroke, 24 grid) ────────────────────────────────── */
const PATHS = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  users: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  receipt: 'M6 3h12v18l-2.2-1.5L13.5 21l-2.5-1.6L8.5 21l-2.3-1.5L4 21V5a2 2 0 0 1 2-2ZM9 8h6M9 12h6M9 16h3',
  percent: 'M19 5 5 19M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-3.5-3.5',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-9 0 1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13',
  lock: 'M6 10V8a6 6 0 1 1 12 0v2M5 10h14v10H5z',
  logout: 'M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 12h9m0 0-3-3m3 3-3 3',
  x: 'M6 6l12 12M18 6 6 18',
  chevR: 'M9 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7',
  store: 'M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M6 13v7h12v-7',
  trendUp: 'M4 16l5-5 3 3 8-8m0 0h-5m5 0v5',
  trendDown: 'M4 8l5 5 3-3 8 8m0 0h-5m5 0v-5',
  money: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 9.5v0M18 14.5v0',
  shield: 'M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0',
};
function I({ name, size = 18, sw = 1.9, className, style }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={PATHS[name] || ''} />
    </svg>
  );
}

/* ── Async + debounce hooks ─────────────────────────────────── */
function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const reload = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve().then(fn)
      .then((data) => { if (alive) setState({ data, loading: false, error: null }); })
      .catch((err) => { if (alive) setState({ data: null, loading: false, error: err.message || 'Error' }); });
    return () => { alive = false; };
  }, deps); // eslint-disable-line
  useEffect(() => reload(), [reload]);
  return { ...state, reload };
}
function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* ── Toast ──────────────────────────────────────────────────── */
const ToastCtx = createContext(() => {});
const useToast = () => useContext(ToastCtx);
function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const show = useCallback((msg, isErr = false) => {
    clearTimeout(timer.current);
    setToast({ msg, isErr });
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && <div className={'toast' + (toast.isErr ? ' err' : '')}>{toast.msg}</div>}
    </ToastCtx.Provider>
  );
}

/* ── Small UI primitives ────────────────────────────────────── */
const Spinner = () => <div className="spinner" />;
const Loading = () => <div className="center"><Spinner /></div>;
function ErrorState({ message, onRetry }) {
  return (
    <div className="center">
      <div className="empty-ic"><I name="x" size={26} /></div>
      <div style={{ fontWeight: 700, color: 'var(--ink)' }}>Gagal memuat</div>
      <div style={{ marginTop: 4 }}>{message || 'Terjadi kesalahan.'}</div>
      {onRetry && <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={onRetry}>Coba lagi</button>}
    </div>
  );
}
function Empty({ icon = 'receipt', title, sub }) {
  return (
    <div className="center">
      <div className="empty-ic"><I name={icon} size={26} /></div>
      <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{title}</div>
      {sub && <div style={{ marginTop: 4 }}>{sub}</div>}
    </div>
  );
}
function Badge({ tone = 'gray', children }) {
  return <span className={'badge badge-' + tone}>{children}</span>;
}
function Trend({ value }) {
  if (value > 0) return <span className="trend-up"><I name="trendUp" size={15} style={{ verticalAlign: '-2px' }} /> +{value}%</span>;
  if (value < 0) return <span className="trend-down"><I name="trendDown" size={15} style={{ verticalAlign: '-2px' }} /> {value}%</span>;
  return <span className="trend-flat">0%</span>;
}
function Modal({ title, onClose, children, foot, width }) {
  return (
    <div className="modal-bd" onClick={onClose}>
      <div className="modal" style={width ? { maxWidth: width } : null} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose}><I name="x" size={17} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  );
}
function Switch({ checked, onChange, disabled }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
    </label>
  );
}
function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars">
      {data.map((d, i) => (
        <div key={d.date || i} className={'col' + (i === data.length - 1 ? ' last' : '')}>
          <div className="bar" style={{ height: ((d.v / max) * 100) + '%' }} title={rupiah(d.v)} />
          <small>{d.d}</small>
        </div>
      ))}
    </div>
  );
}

/* ── Login gate ─────────────────────────────────────────────── */
function AdminLogin({ existingUser, onAuthed }) {
  const [email, setEmail] = useState(existingUser ? existingUser.email : '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(existingUser ? 'Akun ini bukan admin. Masuk dengan akun admin.' : '');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const user = await API.login({ email, password });
      if (!user.isAdmin) { API.logout(); setErr('Akun ini bukan admin.'); }
      else onAuthed(user);
    } catch (e2) { setErr(e2.message || 'Gagal masuk'); }
    finally { setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 8 }}>
          <div className="mark" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--green-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <img src="assets/logo.png" alt="" style={{ width: '84%', height: '84%', objectFit: 'contain' }} />
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-.02em' }}>Panel Admin</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>Dapoer Anden</div>
          </div>
        </div>
        <p style={{ color: 'var(--muted)', fontSize: 13, margin: '4px 0 20px' }}>Masuk dengan akun yang memiliki akses admin.</p>
        <div className="field">
          <label className="label">Email</label>
          <input className="input" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@dapoeranden.id" required />
        </div>
        <div className="field">
          <label className="label">Kata sandi</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
        </div>
        {err && <div className="badge badge-red" style={{ marginBottom: 14 }}>{err}</div>}
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
    </div>
  );
}

/* ── Overview ───────────────────────────────────────────────── */
function Kpi({ icon, tone, label, value, foot }) {
  const bg = { green: 'var(--green-soft)', orange: 'var(--orange-soft)', yellow: 'var(--yellow-soft)', gray: '#EEF1F4' }[tone] || '#EEF1F4';
  const fg = { green: 'var(--green-deep)', orange: 'var(--orange-deep)', yellow: '#9A6B00', gray: 'var(--ink-2)' }[tone] || 'var(--ink-2)';
  return (
    <div className="kpi">
      <div className="ic" style={{ background: bg, color: fg }}><I name={icon} size={20} /></div>
      <div className="k-label">{label}</div>
      <div className="k-val num">{value}</div>
      {foot && <div className="k-foot">{foot}</div>}
    </div>
  );
}
function OverviewPage() {
  const { data, loading, error, reload } = useAsync(() => API.admin.overview(), []);
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const d = data;
  return (
    <div>
      <div className="kpi-grid" style={{ marginBottom: 18 }}>
        <Kpi icon="money" tone="green" label="Total penjualan (semua waktu)" value={rupiahShort(d.totals.sales)} foot={<span className="trend-flat">{d.totals.receipts.toLocaleString('id-ID')} nota</span>} />
        <Kpi icon="store" tone="orange" label="Warung aktif" value={d.totals.activeWarungs} foot={<span className="trend-flat">dari {d.totals.users} pengguna</span>} />
        <Kpi icon="money" tone="yellow" label="Penjualan bulan ini" value={rupiahShort(d.month.total)} foot={<Trend value={d.month.trend} />} />
        <Kpi icon="receipt" tone="gray" label="Nota hari ini" value={d.today.count} foot={<span className="trend-flat">{rupiah(d.today.total)}</span>} />
      </div>

      <div className="row wrap" style={{ marginBottom: 18 }}>
        <div className="card" style={{ flex: 2, minWidth: 360 }}>
          <div className="card-head"><h3>Penjualan 7 hari terakhir</h3><span className="sub">seluruh warung · WIB</span></div>
          <div className="card-pad"><Bars data={d.week} /></div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: 280 }}>
          <div className="card-head"><h3>Ringkasan periode</h3></div>
          <div className="card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[['Hari ini', d.today], ['Bulan ini', d.month], ['Tahun ini', d.year]].map(([lbl, p]) => (
              <div key={lbl} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>{lbl}</div>
                  <div style={{ fontSize: 18, fontWeight: 800 }} className="num">{rupiah(p.total)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}><Trend value={p.trend} /></div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.count} nota</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="row wrap">
        <div className="card" style={{ flex: 1, minWidth: 340 }}>
          <div className="card-head"><h3>Warung teratas</h3><span className="sub">berdasarkan penjualan</span></div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Warung</th><th className="r">Nota</th><th className="r">Penjualan</th></tr></thead>
              <tbody>
                {d.topWarungs.map((w) => (
                  <tr key={w.id}>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="wav">{initials(w.nama)}</span><div><div className="strong">{w.nama}</div><div style={{ fontSize: 12, color: 'var(--muted)' }}>{w.email}</div></div></div></td>
                    <td className="r num">{w.receiptCount}</td>
                    <td className="r num strong">{rupiah(w.totalSales)}</td>
                  </tr>
                ))}
                {d.topWarungs.length === 0 && <tr><td colSpan={3}><Empty icon="store" title="Belum ada warung" /></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: 340 }}>
          <div className="card-head"><h3>Nota terbaru</h3><span className="sub">lintas warung</span></div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Invoice</th><th>Warung</th><th className="r">Total</th></tr></thead>
              <tbody>
                {d.recentReceipts.map((r) => (
                  <tr key={r.id}>
                    <td><div className="strong mono">{r.invoiceNo}</div><div style={{ fontSize: 12, color: 'var(--muted)' }}>{fmtDateTime(r.issuedAt)}</div></td>
                    <td>{r.warung}</td>
                    <td className="r num strong">{rupiah(r.total)}</td>
                  </tr>
                ))}
                {d.recentReceipts.length === 0 && <tr><td colSpan={3}><Empty title="Belum ada nota" /></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Users ──────────────────────────────────────────────────── */
function UsersPage() {
  const toast = useToast();
  const [rawSearch, setRawSearch] = useState('');
  const search = useDebounced(rawSearch, 300);
  const [sort, setSort] = useState('sales');
  const me = window.__adminUser || {};
  const { data, loading, error, reload } = useAsync(() => API.admin.users({ search, sort }), [search, sort]);
  const [modal, setModal] = useState(null); // {type:'add'|'detail'|'pw'|'del', user}

  const SORTS = [['sales', 'Penjualan'], ['receipts', 'Nota'], ['newest', 'Terbaru'], ['name', 'Nama']];

  return (
    <div>
      <div className="toolbar">
        <div className="search">
          <I name="search" size={17} />
          <input className="input" placeholder="Cari nama warung atau email…" value={rawSearch} onChange={(e) => setRawSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)}>
          {SORTS.map(([v, l]) => <option key={v} value={v}>Urut: {l}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <button className="btn btn-primary" onClick={() => setModal({ type: 'add' })}><I name="plus" size={16} /> Tambah pengguna</button>
      </div>

      <div className="card">
        {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Warung</th><th>Email</th><th>Peran</th>
                  <th className="r">Nota</th><th className="r">Penjualan</th><th className="r">PPN</th>
                  <th>Bergabung</th><th className="r">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="wav">{initials(u.nama)}</span>
                        <a className="strong" style={{ cursor: 'pointer', color: 'var(--green-deep)' }} onClick={() => setModal({ type: 'detail', user: u })}>{u.nama}</a>
                      </div>
                    </td>
                    <td style={{ color: 'var(--ink-2)' }}>{u.email}</td>
                    <td>{u.isAdmin ? <Badge tone="green">Admin</Badge> : <Badge tone="gray">Warung</Badge>}</td>
                    <td className="r num">{u.receiptCount}</td>
                    <td className="r num strong">{rupiah(u.totalSales)}</td>
                    <td className="r num">{u.pajak}%</td>
                    <td style={{ color: 'var(--muted)' }}>{fmtDate(u.createdAt)}</td>
                    <td className="r">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button className="icon-btn" title="Atur ulang sandi" onClick={() => setModal({ type: 'pw', user: u })}><I name="lock" size={15} /></button>
                        <button className="icon-btn" title="Detail" onClick={() => setModal({ type: 'detail', user: u })}><I name="chevR" size={15} /></button>
                        <button className="icon-btn" title="Hapus" style={{ color: u.id === me.id ? 'var(--line-2)' : 'var(--red)' }}
                          disabled={u.id === me.id} onClick={() => setModal({ type: 'del', user: u })}><I name="trash" size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {data.length === 0 && <tr><td colSpan={8}><Empty icon="users" title="Tidak ada pengguna" sub="Coba ubah kata kunci pencarian." /></td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal?.type === 'add' && <AddUserModal onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); toast('Pengguna dibuat'); }} />}
      {modal?.type === 'pw' && <ResetPwModal user={modal.user} onClose={() => setModal(null)} onDone={() => { setModal(null); toast('Kata sandi diperbarui'); }} />}
      {modal?.type === 'del' && <DeleteUserModal user={modal.user} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); toast('Pengguna dihapus'); }} />}
      {modal?.type === 'detail' && <UserDetailModal userId={modal.user.id} me={me} onClose={() => setModal(null)} onChanged={reload} />}
    </div>
  );
}

function AddUserModal({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ email: '', password: '', namaWarung: '', isAdmin: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e });
  const submit = async () => {
    setBusy(true);
    try { await API.admin.createUser(f); onDone(); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Tambah pengguna" onClose={onClose}
      foot={<><button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>{busy ? 'Menyimpan…' : 'Simpan'}</button></>}>
      <div className="field"><label className="label">Email</label><input className="input" type="email" value={f.email} onChange={set('email')} placeholder="warung@contoh.id" /></div>
      <div className="field"><label className="label">Kata sandi</label><input className="input" type="text" value={f.password} onChange={set('password')} placeholder="min. 6 karakter" /></div>
      <div className="field"><label className="label">Nama warung</label><input className="input" value={f.namaWarung} onChange={set('namaWarung')} placeholder="Warung Saya" /></div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 2px' }}>
        <div><div style={{ fontWeight: 600 }}>Jadikan admin</div><div className="hint" style={{ margin: 0 }}>Bisa mengakses panel ini.</div></div>
        <Switch checked={f.isAdmin} onChange={(v) => setF({ ...f, isAdmin: v })} />
      </div>
    </Modal>
  );
}

function ResetPwModal({ user, onClose, onDone }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await API.admin.setPassword(user.id, pw); onDone(); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Atur ulang kata sandi" onClose={onClose}
      foot={<><button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-primary" disabled={busy || pw.length < 6} onClick={submit}>{busy ? 'Menyimpan…' : 'Simpan'}</button></>}>
      <p style={{ marginTop: 0, color: 'var(--ink-2)' }}>Kata sandi baru untuk <b>{user.email}</b>.</p>
      <div className="field"><label className="label">Kata sandi baru</label><input className="input" type="text" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="min. 6 karakter" /></div>
    </Modal>
  );
}

function DeleteUserModal({ user, onClose, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await API.admin.deleteUser(user.id); onDone(); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Hapus pengguna" width={420} onClose={onClose}
      foot={<><button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-danger" disabled={busy} onClick={submit}>{busy ? 'Menghapus…' : 'Hapus permanen'}</button></>}>
      <p style={{ marginTop: 0 }}>Hapus <b>{user.nama}</b> ({user.email})? Semua nota, menu, dan pengaturannya akan ikut terhapus permanen.</p>
    </Modal>
  );
}

function UserDetailModal({ userId, me, onClose, onChanged }) {
  const toast = useToast();
  const { data: u, loading, error, reload } = useAsync(() => API.admin.getUser(userId), [userId]);
  const [savingPajak, setSavingPajak] = useState(false);
  const [pajak, setPajak] = useState('');
  useEffect(() => { if (u) setPajak(String(u.pajak)); }, [u]);

  const toggleAdmin = async (v) => {
    try { await API.admin.updateUser(userId, { isAdmin: v }); reload(); onChanged(); toast(v ? 'Dijadikan admin' : 'Akses admin dicabut'); }
    catch (e) { toast(e.message || 'Gagal', true); }
  };
  const savePajak = async () => {
    setSavingPajak(true);
    try { await API.admin.updateUser(userId, { pajak: Number(pajak) }); reload(); onChanged(); toast('PPN warung diperbarui'); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setSavingPajak(false); }
  };

  return (
    <Modal title="Detail pengguna" width={560} onClose={onClose}>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 13, marginBottom: 18 }}>
            <span className="wav" style={{ width: 46, height: 46, borderRadius: 12, fontSize: 18 }}>{initials(u.nama)}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{u.nama}</div>
              <div style={{ color: 'var(--muted)', fontSize: 13 }}>{u.email}</div>
            </div>
            {u.isAdmin ? <Badge tone="green">Admin</Badge> : <Badge tone="gray">Warung</Badge>}
          </div>

          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 18 }}>
            <div className="kpi" style={{ padding: 14 }}><div className="k-label">Total nota</div><div className="k-val num" style={{ fontSize: 20 }}>{u.receiptCount}</div></div>
            <div className="kpi" style={{ padding: 14 }}><div className="k-label">Total penjualan</div><div className="k-val num" style={{ fontSize: 20 }}>{rupiahShort(u.totalSales)}</div></div>
            <div className="kpi" style={{ padding: 14 }}><div className="k-label">Nota terakhir</div><div className="k-val" style={{ fontSize: 14, marginTop: 8 }}>{fmtDate(u.lastReceiptAt)}</div></div>
          </div>

          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div><div style={{ fontWeight: 700 }}>Akses admin</div><div className="hint" style={{ margin: 0 }}>Izinkan masuk ke panel ini.</div></div>
              <Switch checked={u.isAdmin} disabled={u.id === me.id} onChange={toggleAdmin} />
            </div>
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="label">PPN warung (%)</label>
                <input className="input" type="number" min="0" max="100" step="0.5" value={pajak} onChange={(e) => setPajak(e.target.value)} />
                <div className="hint">Tarif pajak default untuk nota baru warung ini.</div>
              </div>
              <button className="btn btn-primary" disabled={savingPajak} onClick={savePajak}>{savingPajak ? '…' : 'Simpan'}</button>
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Nota terbaru</div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Invoice</th><th>Pelanggan</th><th>Tanggal</th><th className="r">Total</th></tr></thead>
              <tbody>
                {u.recentReceipts.map((r) => (
                  <tr key={r.id}><td className="mono strong">{r.invoiceNo}</td><td>{r.customer || '—'}</td><td style={{ color: 'var(--muted)' }}>{fmtDateTime(r.issuedAt)}</td><td className="r num strong">{rupiah(r.total)}</td></tr>
                ))}
                {u.recentReceipts.length === 0 && <tr><td colSpan={4}><Empty title="Belum ada nota" /></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ── Receipts (platform-wide, monthly) ──────────────────────── */
function ReceiptsPage() {
  const months = useAsync(() => API.admin.receiptMonths(), []);
  const users = useAsync(() => API.admin.users({ sort: 'name' }), []);
  const [month, setMonth] = useState('');
  const [userId, setUserId] = useState('');
  const [rawSearch, setRawSearch] = useState('');
  const search = useDebounced(rawSearch, 300);
  const data = useAsync(() => API.admin.receipts({ month: month || undefined, userId: userId || undefined, search, limit: 300 }), [month, userId, search]);

  return (
    <div>
      <div className="toolbar">
        <select className="select" style={{ width: 'auto' }} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Semua bulan</option>
          {(months.data || []).map((m) => <option key={m.month} value={m.month}>{monthLabel(m.month)} ({m.count})</option>)}
        </select>
        <select className="select" style={{ width: 'auto', maxWidth: 220 }} value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Semua warung</option>
          {(users.data || []).filter((u) => u.receiptCount > 0).map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
        </select>
        <div className="search">
          <I name="search" size={17} />
          <input className="input" placeholder="Cari invoice / pelanggan…" value={rawSearch} onChange={(e) => setRawSearch(e.target.value)} />
        </div>
      </div>

      {data.data && (
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="kpi" style={{ flex: 1, padding: 16 }}><div className="k-label">Jumlah nota</div><div className="k-val num" style={{ fontSize: 22 }}>{data.data.total.toLocaleString('id-ID')}</div></div>
          <div className="kpi" style={{ flex: 1, padding: 16 }}><div className="k-label">Total penjualan</div><div className="k-val num" style={{ fontSize: 22 }}>{rupiah(data.data.sum)}</div></div>
          <div className="kpi" style={{ flex: 1, padding: 16 }}><div className="k-label">Periode</div><div className="k-val" style={{ fontSize: 15, marginTop: 8 }}>{month ? monthLabel(month) : 'Semua waktu'}</div></div>
        </div>
      )}

      <div className="card">
        {data.loading ? <Loading /> : data.error ? <ErrorState message={data.error} onRetry={data.reload} /> : (
          data.data.receipts.length === 0 ? <Empty title="Tidak ada nota" sub="Coba ubah filter bulan / warung." /> : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Invoice</th><th>Warung</th><th>Pelanggan</th><th>Tanggal</th><th>Bayar</th><th className="r">Subtotal</th><th className="r">PPN</th><th className="r">Total</th></tr></thead>
                <tbody>
                  {data.data.receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="mono strong">{r.invoiceNo}</td>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="wav" style={{ width: 26, height: 26, fontSize: 11 }}>{initials(r.warung)}</span>{r.warung}</div></td>
                      <td>{r.customer || '—'}</td>
                      <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>{fmtDateTime(r.issuedAt)}</td>
                      <td><Badge tone="gray">{r.paymentMethod}</Badge></td>
                      <td className="r num">{rupiah(r.subtotal)}</td>
                      <td className="r num" style={{ color: 'var(--muted)' }}>{r.taxAmount ? rupiah(r.taxAmount) : '—'}</td>
                      <td className="r num strong">{rupiah(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
}

/* ── PPN settings ───────────────────────────────────────────── */
function PpnPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => API.admin.config(), []);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [confirmApply, setConfirmApply] = useState(false);
  useEffect(() => { if (data) setForm({ ppnEnabled: data.ppnEnabled, ppnRate: String(data.ppnRate), ppnLabel: data.ppnLabel }); }, [data]);

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!form) return <Loading />;

  const save = async () => {
    setBusy(true);
    try { await API.admin.updateConfig({ ppnEnabled: form.ppnEnabled, ppnRate: Number(form.ppnRate), ppnLabel: form.ppnLabel }); reload(); toast('Pengaturan PPN disimpan'); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setBusy(false); }
  };
  const applyAll = async () => {
    setApplying(true);
    try { const r = await API.admin.applyPpn(); setConfirmApply(false); toast(`PPN ${r.pajak}% diterapkan ke ${r.updated} warung`); }
    catch (e) { toast(e.message || 'Gagal', true); }
    finally { setApplying(false); }
  };

  return (
    <div style={{ maxWidth: 620 }}>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>Fitur PPN (Pajak Pertambahan Nilai)</h3></div>
        <div className="card-pad">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
            <div><div style={{ fontWeight: 700 }}>Aktifkan PPN</div><div className="hint" style={{ margin: 0 }}>Saat aktif, warung baru otomatis memakai tarif di bawah.</div></div>
            <Switch checked={form.ppnEnabled} onChange={(v) => setForm({ ...form, ppnEnabled: v })} />
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label className="label">Tarif default (%)</label>
              <input className="input" type="number" min="0" max="100" step="0.5" value={form.ppnRate} disabled={!form.ppnEnabled} onChange={(e) => setForm({ ...form, ppnRate: e.target.value })} />
              <div className="hint">PPN Indonesia saat ini 11%.</div>
            </div>
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label className="label">Label pada nota</label>
              <input className="input" value={form.ppnLabel} maxLength={20} onChange={(e) => setForm({ ...form, ppnLabel: e.target.value })} placeholder="PPN" />
              <div className="hint">Mis. “PPN”, “Pajak”.</div>
            </div>
          </div>
          <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan pengaturan'}</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Terapkan ke semua warung</h3></div>
        <div className="card-pad">
          <p style={{ marginTop: 0, color: 'var(--ink-2)' }}>
            Menyetel tarif PPN <b>setiap warung</b> ke tarif default ({form.ppnEnabled ? form.ppnRate + '%' : '0% — fitur nonaktif'}).
            Nota yang sudah terbit tidak berubah; hanya berlaku untuk nota baru.
          </p>
          <button className="btn btn-warm" onClick={() => setConfirmApply(true)}><I name="percent" size={16} /> Terapkan ke semua warung</button>
        </div>
      </div>

      {confirmApply && (
        <Modal title="Terapkan PPN ke semua warung" width={440} onClose={() => setConfirmApply(false)}
          foot={<><button className="btn btn-ghost" onClick={() => setConfirmApply(false)}>Batal</button>
            <button className="btn btn-warm" disabled={applying} onClick={applyAll}>{applying ? 'Menerapkan…' : 'Ya, terapkan'}</button></>}>
          <p style={{ marginTop: 0 }}>Tarif PPN semua warung akan diset ke <b>{form.ppnEnabled ? form.ppnRate + '%' : '0%'}</b>. Lanjutkan?</p>
        </Modal>
      )}
    </div>
  );
}

/* ── Shell ──────────────────────────────────────────────────── */
const NAV = [
  { id: 'overview', label: 'Ringkasan', icon: 'grid', title: 'Ringkasan', sub: 'Performa seluruh warung' },
  { id: 'users', label: 'Pengguna', icon: 'users', title: 'Pengguna', sub: 'Kelola akun & warung' },
  { id: 'receipts', label: 'Nota', icon: 'receipt', title: 'Nota', sub: 'Semua nota lintas warung' },
  { id: 'ppn', label: 'Pengaturan PPN', icon: 'percent', title: 'Pengaturan PPN', sub: 'Konfigurasi pajak global' },
];
function Shell({ user, onLogout }) {
  const [page, setPage] = useState('overview');
  const active = NAV.find((n) => n.id === page);
  return (
    <div className="admin">
      <aside className="sidebar">
        <div className="brand">
          <div className="mark"><img src="assets/logo.png" alt="" /></div>
          <div><b>Dapoer Anden</b><span>Panel Admin</span></div>
        </div>
        <nav className="nav">
          <div className="nav-sec">Menu</div>
          {NAV.map((n) => (
            <button key={n.id} className={'nav-item' + (page === n.id ? ' on' : '')} onClick={() => setPage(n.id)}>
              <I name={n.icon} className="ico" /><span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <div className="av">{initials(user.email)}</div>
            <div style={{ minWidth: 0 }}><b>{user.email}</b><small>Admin</small></div>
          </div>
          <button className="nav-item" onClick={onLogout}><I name="logout" className="ico" /><span>Keluar</span></button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div><h1>{active.title}</h1><div className="sub">{active.sub}</div></div>
          <a className="btn btn-ghost btn-sm" href="/" title="Buka aplikasi warung">Buka aplikasi <I name="chevR" size={15} /></a>
        </header>
        <div className="content">
          {page === 'overview' && <OverviewPage />}
          {page === 'users' && <UsersPage />}
          {page === 'receipts' && <ReceiptsPage />}
          {page === 'ppn' && <PpnPage />}
        </div>
      </main>
    </div>
  );
}

/* ── Root ───────────────────────────────────────────────────── */
function App() {
  const [auth, setAuth] = useState({ loading: true, user: null });
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!API.isAuthed()) { if (alive) setAuth({ loading: false, user: null }); return; }
      try { const u = await API.me(); if (alive) setAuth({ loading: false, user: u }); }
      catch { if (alive) setAuth({ loading: false, user: null }); }
    })();
    return () => { alive = false; };
  }, []);

  if (auth.loading) return <div className="login-wrap"><Spinner /></div>;
  if (!auth.user || !auth.user.isAdmin) {
    return <AdminLogin existingUser={auth.user && !auth.user.isAdmin ? auth.user : null} onAuthed={(u) => setAuth({ loading: false, user: u })} />;
  }
  window.__adminUser = auth.user; // shared with UsersPage for self-action guards
  return (
    <ToastProvider>
      <Shell user={auth.user} onLogout={() => { API.logout(); setAuth({ loading: false, user: null }); }} />
    </ToastProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
