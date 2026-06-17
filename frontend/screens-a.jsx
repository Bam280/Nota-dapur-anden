// screens-a.jsx — Login, Beranda (Dashboard), Laporan
const { useState: useStateA } = React;

const greeting = () => {
  const h = new Date().getHours();
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam';
};

// ─────────────────────────────────────────────────────────────
// LOGIN / DAFTAR
// ─────────────────────────────────────────────────────────────
function LoginScreen({ onAuthed, toast }) {
  const [mode, setMode] = useStateA('masuk');
  const [show, setShow] = useStateA(false);
  const [nama, setNama] = useStateA('');
  const [email, setEmail] = useStateA('');
  const [pass, setPass] = useStateA('');
  const [busy, setBusy] = useStateA(false);
  const daftar = mode === 'daftar';

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !pass) { toast('!Email dan kata sandi wajib diisi'); return; }
    if (daftar && pass.length < 6) { toast('!Kata sandi minimal 6 karakter'); return; }
    setBusy(true);
    try {
      const user = daftar
        ? await API.register({ email: email.trim(), password: pass, namaWarung: nama.trim() })
        : await API.login({ email: email.trim(), password: pass });
      onAuthed(user);
    } catch (e) {
      toast('!' + (e.message || 'Gagal masuk'));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) { toast('!Isi email dulu untuk reset kata sandi'); return; }
    try { await API.forgotPassword(email.trim()); toast('Jika email terdaftar, tautan reset dikirim'); }
    catch (e) { toast('!' + e.message); }
  };

  return (
    <div className="scr" style={{ background: 'linear-gradient(170deg, #FCEFD9 0%, #FBF4EA 38%, #FBF4EA 100%)' }}>
      <div className="scr-body da-scroll" style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Hero */}
        <div style={{ padding: 'calc(var(--safe-top) + 20px) 26px 26px', textAlign: 'center', position: 'relative' }}>
          <div style={{ position: 'absolute', top: 30, right: -40, width: 180, height: 180, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(246,182,30,0.30), transparent 70%)' }} />
          <div style={{ position: 'absolute', top: 120, left: -50, width: 170, height: 170, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(31,138,76,0.16), transparent 70%)' }} />
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18, position: 'relative' }}>
            <div className="avatar-ring fade-up" style={{ width: 104, height: 104, borderRadius: 30, boxShadow: 'var(--shadow-lg)' }}>
              <img src="assets/logo.png" alt="Dapoer Anden" style={{ width: '86%', height: '86%', objectFit: 'contain' }} />
            </div>
          </div>
          <h1 className="fade-up" style={{ margin: 0, fontSize: 27, fontWeight: 800, color: T.ink, letterSpacing: '-0.03em' }}>
            Selamat datang 👋
          </h1>
          <p className="fade-up" style={{ margin: '8px auto 0', maxWidth: 280, fontSize: 14.5, lineHeight: 1.5, color: T.ink2, fontWeight: 500 }}>
            Buat nota digital yang rapi & profesional untuk warung Anda — dalam hitungan detik.
          </p>
        </div>

        {/* Card */}
        <div style={{ flex: 1, padding: '6px 22px 28px' }}>
          <div className="card" style={{ padding: 20 }}>
            <div className="seg" style={{ marginBottom: 18 }}>
              <button className={!daftar ? 'on' : ''} onClick={() => setMode('masuk')}>Masuk</button>
              <button className={daftar ? 'on' : ''} onClick={() => setMode('daftar')}>Daftar</button>
            </div>

            {daftar && (
              <div style={{ marginBottom: 14 }}>
                <label className="label">Nama Warung</label>
                <input className="input" placeholder="cth. Dapoer Anden" value={nama} onChange={(e) => setNama(e.target.value)} />
              </div>
            )}
            <div style={{ marginBottom: 14 }}>
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="nama@email.com" value={email}
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div style={{ marginBottom: daftar ? 18 : 10 }}>
              <label className="label">Kata Sandi</label>
              <div style={{ position: 'relative' }}>
                <input className="input" type={show ? 'text' : 'password'} placeholder="••••••••" value={pass}
                  onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()}
                  autoComplete={daftar ? 'new-password' : 'current-password'} style={{ paddingRight: 48 }} />
                <button className="tap" onClick={() => setShow(!show)} style={{ position: 'absolute', right: 6, top: 6, width: 38, height: 38,
                  border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="eye" size={20} color={show ? T.green : T.muted} />
                </button>
              </div>
            </div>

            {!daftar && (
              <div style={{ textAlign: 'right', marginBottom: 8 }}>
                <button className="btn-ghost" onClick={forgot} style={{ fontSize: 13, fontWeight: 700 }}>Lupa kata sandi?</button>
              </div>
            )}

            <button className="btn btn-green btn-block" onClick={submit} disabled={busy} style={{ marginTop: 6, opacity: busy ? 0.7 : 1 }}>
              {busy ? <Spinner size={18} color="#fff" /> : (<>{daftar ? 'Buat Akun' : 'Masuk'}<Icon name="chevR" size={18} color="#fff" /></>)}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              <span style={{ fontSize: 12, color: T.muted, fontWeight: 600 }}>atau</span>
              <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
            </div>
            <button className="btn btn-outline btn-block" onClick={() => toast('Login Google belum tersedia')}>
              <span style={{ fontWeight: 800, color: '#4285F4' }}>G</span>&nbsp;Lanjut dengan Google
            </button>
          </div>

          {daftar && (
            <p style={{ textAlign: 'center', fontSize: 11.5, color: T.muted, marginTop: 16, lineHeight: 1.5, padding: '0 8px' }}>
              Dengan mendaftar, Anda menyetujui Ketentuan Layanan & Kebijakan Privasi Dapoer Anden.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// BERANDA (Dashboard)
// ─────────────────────────────────────────────────────────────
function HomeScreen({ user, settings, onOpenReceipt, onCreate, go, toast }) {
  const [range, setRange] = useStateA('Harian');
  const { data, loading, error, reload } = useAsync(
    () => Promise.all([API.dashboard(), API.listReceipts({ limit: 4 })]).then(([dash, list]) => ({ dash, recent: list.receipts })),
    [],
  );

  const warung = settings?.nama || (SETTINGS.nama);
  const header = (
    <div style={{ padding: 'var(--safe-top) 18px 4px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <Logo size={46} radius={15} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12.5, color: T.muted, fontWeight: 600 }}>{greeting()},</div>
        <div style={{ fontSize: 18, fontWeight: 800, color: T.ink, letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{warung}</div>
      </div>
    </div>
  );

  if (loading) return <div className="scr"><div className="scr-body">{header}<Loading /></div></div>;
  if (error) return <div className="scr"><div className="scr-body">{header}<ErrorBox message={error} onRetry={reload} /></div></div>;

  const { dash, recent } = data;
  const cur = range === 'Harian' ? { ...dash.today, label: 'Penjualan Hari Ini' }
    : range === 'Bulanan' ? { ...dash.month, label: 'Penjualan Bulan Ini' }
    : { ...dash.year, label: 'Penjualan Tahun Ini' };
  const week = dash.week || [];
  const weekSum = week.reduce((s, d) => s + d.v, 0);
  const peak = week.reduce((a, b) => (b.v > a.v ? b : a), { d: '-', v: 0 });

  return (
    <div className="scr">
      <div className="scr-body da-scroll" style={{ paddingBottom: 24 }}>
        {header}

        {/* Hero sales card */}
        <div style={{ padding: '12px 18px 0' }}>
          <div className="fade-up" style={{ borderRadius: 24, padding: 20, background: T.gradGreen, color: '#fff', position: 'relative', overflow: 'hidden',
            boxShadow: '0 16px 32px rgba(15,110,58,0.32)' }}>
            <div style={{ position: 'absolute', top: -40, right: -30, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ position: 'absolute', bottom: -50, right: 30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(246,182,30,0.18)' }} />
            <div style={{ position: 'relative' }}>
              <div className="seg" style={{ background: 'rgba(255,255,255,0.16)', marginBottom: 18 }}>
                {['Harian', 'Bulanan', 'Tahunan'].map((o) => (
                  <button key={o} className={range === o ? 'on' : ''} onClick={() => setRange(o)}
                    style={range === o ? { background: '#fff', color: T.greenDeep } : { color: 'rgba(255,255,255,0.85)' }}>{o}</button>
                ))}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.9 }}>{cur.label}</div>
              <div className="num" style={{ fontSize: 38, fontWeight: 800, letterSpacing: '-0.03em', margin: '4px 0 10px', lineHeight: 1 }}>
                {rupiah(cur.total)}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Pill tone="glass"><Icon name="trendUp" size={13} color="#fff" sw={2.4} /> {cur.trend >= 0 ? '+' : ''}{cur.trend}%</Pill>
                <span style={{ fontSize: 12.5, opacity: 0.9, fontWeight: 500 }}>{cur.count} transaksi</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div style={{ padding: '16px 18px 4px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <button className="card tap" onClick={onCreate} style={{ padding: 16, textAlign: 'left', border: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--orange-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="plus" size={22} color={T.orangeDeep} sw={2.4} />
            </div>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: T.ink }}>Buat Nota</div>
              <div style={{ fontSize: 11.5, color: T.muted, fontWeight: 500 }}>Transaksi baru</div>
            </div>
          </button>
          <button className="card tap" onClick={() => go('laporan')} style={{ padding: 16, textAlign: 'left', border: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--green-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chart" size={22} color={T.greenDeep} sw={2.2} />
            </div>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: T.ink }}>Laporan</div>
              <div style={{ fontSize: 11.5, color: T.muted, fontWeight: 500 }}>Analisa penjualan</div>
            </div>
          </button>
        </div>

        {/* Weekly chart */}
        <div style={{ padding: '12px 18px 0' }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>7 Hari Terakhir</div>
                <div style={{ fontSize: 12, color: T.muted, fontWeight: 500 }}>Total {rupiahShort(weekSum)} minggu ini</div>
              </div>
              {peak.v > 0 && <Pill tone="orange"><Icon name="trendUp" size={13} color={T.orangeDeep} sw={2.4} /> {peak.d} tertinggi</Pill>}
            </div>
            {weekSum > 0 ? <BarChart data={week} /> : <EmptyState icon="chart" title="Belum ada penjualan minggu ini" />}
          </div>
        </div>

        {/* Recent receipts */}
        <div style={{ padding: '20px 18px 4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 15.5, fontWeight: 800, color: T.ink }}>Transaksi Terbaru</div>
          <button className="btn-ghost" style={{ fontSize: 13, fontWeight: 700, padding: 4 }} onClick={() => go('riwayat')}>Lihat semua</button>
        </div>
        <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {recent.length === 0
            ? <EmptyState title="Belum ada nota" sub="Tekan tombol + untuk membuat nota pertama" />
            : recent.map((r) => <ReceiptRow key={r.dbId} r={r} onClick={() => onOpenReceipt(r)} />)}
        </div>
      </div>
    </div>
  );
}

// Shared receipt list row
function ReceiptRow({ r, onClick }) {
  const t = new Date(r.dateISO);
  const time = t.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return (
    <button className="card tap" onClick={onClick} style={{ padding: 14, border: 'none', display: 'flex', alignItems: 'center', gap: 13, textAlign: 'left' }}>
      <div style={{ width: 46, height: 46, borderRadius: 14, background: 'var(--green-soft)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name="receipt" size={22} color={T.greenDeep} sw={1.9} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 700, color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {r.cust || 'Pelanggan Umum'}
        </div>
        <div style={{ fontSize: 11.5, color: T.muted, fontWeight: 500, marginTop: 1 }}>{r.id} · {time}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className="num" style={{ fontSize: 14.5, fontWeight: 800, color: T.ink }}>{rupiah(totalOf(r))}</div>
        <div style={{ fontSize: 11, color: T.green, fontWeight: 700, marginTop: 1 }}>{r.paid}</div>
      </div>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// LAPORAN
// ─────────────────────────────────────────────────────────────
const PERIOD_MAP = { Mingguan: 'week', Bulanan: 'month', Tahunan: 'year' };

function ReportScreen({ go, toast }) {
  const [range, setRange] = useStateA('Bulanan');
  const { data, loading, error, reload } = useAsync(
    () => Promise.all([API.report(PERIOD_MAP[range]), API.dashboard()]).then(([rep, dash]) => ({ rep, week: dash.week })),
    [range],
  );

  const top = data?.rep?.topItems || [];
  const maxRev = Math.max(1, ...top.map((i) => i.rev));

  return (
    <div className="scr">
      <div className="scr-body da-scroll" style={{ paddingBottom: 24 }}>
        <TopBar title="Laporan Penjualan" sub="Pantau performa warung Anda" right={
          <button className="tap" style={{ width: 40, height: 40, borderRadius: 13, border: '1px solid var(--line)',
            background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-sm)' }}>
            <Icon name="calendar" size={20} color={T.ink} />
          </button>} />

        <div style={{ padding: '0 18px' }}>
          <Seg options={['Mingguan', 'Bulanan', 'Tahunan']} value={range} onChange={setRange} />
        </div>

        {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : (() => {
          const rep = data.rep;
          return (
            <>
              {/* Summary stat grid */}
              <div style={{ padding: '14px 18px 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <StatCard icon="cash" tone="green" label="Total Penjualan" value={rupiahShort(rep.totalSales)} />
                <StatCard icon="receipt" tone="orange" label="Jumlah Nota" value={rep.receiptCount.toLocaleString('id-ID')} />
                <StatCard icon="trendUp" tone="yellow" label="Rata-rata / Nota" value={rupiahShort(rep.avgPerReceipt)} />
                <StatCard icon="user" tone="green" label="Pelanggan" value={rep.customers.toLocaleString('id-ID')} />
              </div>

              {/* Trend chart (last 7 days) */}
              <div style={{ padding: '14px 18px 0' }}>
                <div className="card" style={{ padding: 18 }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: T.ink, marginBottom: 2 }}>Tren Penjualan</div>
                  <div style={{ fontSize: 12, color: T.muted, fontWeight: 500, marginBottom: 16 }}>Per hari dalam seminggu</div>
                  {(data.week || []).some((d) => d.v > 0)
                    ? <BarChart data={data.week} height={120} />
                    : <EmptyState icon="chart" title="Belum ada data minggu ini" />}
                </div>
              </div>

              {/* Top items */}
              <div style={{ padding: '20px 18px 4px', fontSize: 15.5, fontWeight: 800, color: T.ink }}>Menu Terlaris</div>
              <div style={{ padding: '4px 18px 0' }}>
                {top.length === 0 ? <EmptyState icon="store" title="Belum ada penjualan pada periode ini" /> : (
                  <div className="card" style={{ padding: '6px 16px' }}>
                    {top.map((it, i) => (
                      <div key={it.name} style={{ padding: '13px 0', borderBottom: i < top.length - 1 ? '1px solid var(--line)' : 'none' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                          <span style={{ width: 22, height: 22, borderRadius: 7, background: i === 0 ? T.gradWarm : 'var(--bg-2)',
                            color: i === 0 ? '#fff' : T.ink2, fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: T.ink }}>{it.name}</span>
                          <span className="num" style={{ fontSize: 13.5, fontWeight: 800, color: T.greenDeep }}>{rupiahShort(it.rev)}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 32 }}>
                          <div style={{ flex: 1, height: 7, borderRadius: 99, background: 'var(--bg-2)', overflow: 'hidden' }}>
                            <div style={{ width: `${(it.rev / maxRev) * 100}%`, height: '100%', borderRadius: 99,
                              background: i === 0 ? T.gradWarm : 'linear-gradient(90deg, #8FD0A6, #2EA75C)' }} />
                          </div>
                          <span style={{ fontSize: 11.5, color: T.muted, fontWeight: 600, whiteSpace: 'nowrap' }}>{it.qty} porsi</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

function StatCard({ icon, tone, label, value, trend }) {
  const bg = { green: 'var(--green-soft)', orange: 'var(--orange-soft)', yellow: 'var(--yellow-soft)' }[tone];
  const fg = { green: T.greenDeep, orange: T.orangeDeep, yellow: '#9A6B00' }[tone];
  return (
    <div className="card" style={{ padding: 15 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: 11, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={19} color={fg} sw={2} />
        </div>
        {trend != null && <span style={{ fontSize: 11.5, fontWeight: 800, color: T.green }}>{trend}</span>}
      </div>
      <div className="num" style={{ fontSize: 20, fontWeight: 800, color: T.ink, letterSpacing: '-0.02em' }}>{value}</div>
      <div style={{ fontSize: 11.5, color: T.muted, fontWeight: 600, marginTop: 2 }}>{label}</div>
    </div>
  );
}

Object.assign(window, { LoginScreen, HomeScreen, ReportScreen, ReceiptRow, StatCard });
