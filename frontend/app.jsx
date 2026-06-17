// app.jsx — router, bottom nav, toast, auth bootstrap, device scaling
const { useState: useS, useEffect: useE } = React;

const TABS = [
  { id: 'beranda', icon: 'home', label: 'Beranda' },
  { id: 'riwayat', icon: 'receipt', label: 'Riwayat' },
  { id: 'laporan', icon: 'chart', label: 'Laporan' },
  { id: 'pengaturan', icon: 'gear', label: 'Akun' },
];

function BottomNav({ tab, go, onCreate }) {
  const left = TABS.slice(0, 2), right = TABS.slice(2);
  const item = (t) => (
    <button key={t.id} className={'navitem' + (tab === t.id ? ' on' : '')} onClick={() => go(t.id)}>
      <Icon name={t.icon} size={24} color={tab === t.id ? T.greenDeep : T.muted} sw={tab === t.id ? 2.3 : 2} />
      <span>{t.label}</span>
    </button>
  );
  return (
    <div className="navbar">
      {left.map(item)}
      <div style={{ width: 64, display: 'flex', justifyContent: 'center' }}>
        <button className="fab" onClick={onCreate} aria-label="Buat Nota">
          <Icon name="plus" size={28} color="#fff" sw={2.6} />
        </button>
      </div>
      {right.map(item)}
    </div>
  );
}

function Toast({ msg }) {
  if (!msg) return null;
  const error = msg.startsWith('!');           // prefix "!" → error styling
  const text = error ? msg.slice(1) : msg;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 96, display: 'flex', justifyContent: 'center', zIndex: 90, pointerEvents: 'none' }}>
      <div className="fade-up" style={{ background: error ? '#B3261E' : 'var(--ink)', color: '#fff', padding: '12px 18px', borderRadius: 14,
        fontSize: 13.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 9, boxShadow: '0 10px 26px rgba(42,26,16,0.36)', maxWidth: '80%' }}>
        <Icon name={error ? 'x' : 'checkCircle'} size={18} color={error ? '#fff' : '#7CE0A4'} />
        {text}
      </div>
    </div>
  );
}

// Full-screen centered loader (used during auth bootstrap).
function Splash() {
  return (
    <div className="scr" style={{ background: 'var(--bg)' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="avatar-ring" style={{ width: 84, height: 84, borderRadius: 24, boxShadow: 'var(--shadow-lg)' }}>
          <img src="assets/logo.png" alt="Dapoer Anden" style={{ width: '86%', height: '86%', objectFit: 'contain' }} />
        </div>
        <Spinner />
      </div>
    </div>
  );
}

function App() {
  const [boot, setBoot] = useS(true);
  const [authed, setAuthed] = useS(false);
  const [user, setUser] = useS(null);
  const [settings, setSettings] = useS(null);
  const [tab, setTab] = useS('beranda');
  const [overlay, setOverlay] = useS(null); // 'create' | 'detail'
  const [sel, setSel] = useS(null);
  const [toastMsg, setToastMsg] = useS('');
  const [dataKey, setDataKey] = useS(0); // bump to force list/dashboard refetch

  const toast = (m) => { setToastMsg(m); clearTimeout(window.__t); window.__t = setTimeout(() => setToastMsg(''), 2400); };
  const refresh = () => setDataKey((k) => k + 1);
  const loadSettings = () => API.getSettings().then(setSettings).catch(() => {});

  // Auth bootstrap: resume an existing session if the stored token is valid.
  useE(() => {
    if (!API.isAuthed()) { setBoot(false); return; }
    API.me()
      .then((u) => { setUser(u); setAuthed(true); return loadSettings(); })
      .catch(() => API.logout())
      .finally(() => setBoot(false));
  }, []);

  const onAuthed = (u) => { setUser(u); setAuthed(true); loadSettings(); setTab('beranda'); };
  const logout = () => { API.logout(); setAuthed(false); setUser(null); setSettings(null); setTab('beranda'); setOverlay(null); };

  const openReceipt = (r) => { setSel(r); setOverlay('detail'); };
  const go = (t) => { setOverlay(null); setTab(t); };

  let body;
  if (boot) {
    body = <Splash />;
  } else if (!authed) {
    body = <LoginScreen onAuthed={onAuthed} toast={toast} />;
  } else if (overlay === 'create') {
    body = <CreateScreen settings={settings} onClose={() => setOverlay(null)}
      onSaved={(r) => { setOverlay(null); setTab('riwayat'); refresh(); toast('Nota tersimpan · ' + rupiah(r.total)); }}
      toast={toast} />;
  } else if (overlay === 'detail' && sel) {
    body = <DetailScreen r={sel} settings={settings} onBack={() => { setOverlay(null); refresh(); }}
      onDeleted={() => { setOverlay(null); setTab('riwayat'); refresh(); toast('Nota dihapus'); }} toast={toast} />;
  } else {
    const screen = tab === 'beranda' ? <HomeScreen key={dataKey} user={user} settings={settings} onOpenReceipt={openReceipt} onCreate={() => setOverlay('create')} go={go} toast={toast} />
      : tab === 'riwayat' ? <HistoryScreen key={dataKey} onOpenReceipt={openReceipt} toast={toast} />
      : tab === 'laporan' ? <ReportScreen key={dataKey} go={go} toast={toast} />
      : <SettingsScreen settings={settings} user={user} toast={toast} onSaved={loadSettings} onLogout={logout} />;
    body = (
      <div className="scr">
        <div style={{ flex: 1, minHeight: 0 }}>{screen}</div>
        <BottomNav tab={tab} go={go} onCreate={() => setOverlay('create')} />
      </div>
    );
  }

  return (
    <Shell>
      <div style={{ height: '100%', position: 'relative' }}>
        {body}
        <Toast msg={toastMsg} />
      </div>
    </Shell>
  );
}

// ── Responsive shell ────────────────────────────────────────
// On real phones / narrow viewports → fill the whole screen like an installed
// PWA (honoring the OS safe areas). On wider screens → show the iPhone frame.
function getMode() {
  return (window.innerWidth <= 560 || window.matchMedia('(display-mode: standalone)').matches)
    ? 'full' : 'frame';
}

function Shell({ children }) {
  const [mode, setMode] = useS(getMode());
  useE(() => {
    const f = () => { const m = getMode(); setMode(m); window.__mode = m; fit(); };
    window.__mode = mode; fit();
    window.addEventListener('resize', f);
    window.matchMedia('(orientation: portrait)').addEventListener('change', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  if (mode === 'full') {
    return (
      <div className="fullscreen" style={{ position: 'fixed', inset: 0, width: '100vw', height: '100dvh',
        background: 'var(--bg)', overflow: 'hidden' }}>
        {children}
      </div>
    );
  }
  return <IOSDevice>{children}</IOSDevice>;
}

// ── Fit the fixed 402×874 device into any viewport ──────────
function fit() {
  const el = document.getElementById('device-fit');
  if (!el) return;
  if (window.__mode === 'full') {
    el.style.transform = 'none';
    el.style.width = '100%';
    el.style.height = '100%';
    return;
  }
  el.style.width = '';
  el.style.height = '';
  const m = 24;
  const s = Math.min((window.innerWidth - m) / 402, (window.innerHeight - m) / 874, 1);
  el.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);
setTimeout(fit, 0);

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
setTimeout(fit, 60);
