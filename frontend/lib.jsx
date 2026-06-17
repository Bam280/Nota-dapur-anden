// lib.jsx — shared tokens, icons, data, and UI primitives for Dapoer Anden
const { useState, useRef, useEffect } = React;

// ── Brand tokens (for inline use) ───────────────────────────
const T = {
  green: '#1F8A4C', greenDeep: '#14693A', orange: '#EE7A2B', orangeDeep: '#D65F18',
  yellow: '#F6B61E', ink: '#2A1A10', ink2: '#5C4636', muted: '#978472',
  line: '#EFE4D7', line2: '#E7D8C7', surface: '#FFFFFF', bg: '#FBF4EA',
  gradGreen: 'linear-gradient(150deg, #28A35C 0%, #178A4A 52%, #0F6E3A 100%)',
  gradWarm: 'linear-gradient(135deg, #F6B61E 0%, #EE7A2B 58%, #E2611A 100%)',
};

// ── Currency ────────────────────────────────────────────────
const rupiah = (n) => 'Rp\u00A0' + Math.round(n).toLocaleString('id-ID');
const rupiahShort = (n) => {
  if (n >= 1e6) return 'Rp\u00A0' + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'jt';
  if (n >= 1e3) return 'Rp\u00A0' + (n / 1e3).toFixed(0) + 'rb';
  return rupiah(n);
};

// ── Icon set (stroke, 24 grid) ──────────────────────────────
function Icon({ name, size = 24, color = 'currentColor', sw = 2, fill = 'none', style }) {
  const P = {
    home: <path d="M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />,
    receipt: <path d="M6 3h12v18l-2.2-1.5L13.5 21l-2.5-1.6L8.5 21l-2.3-1.5L4 21V5a2 2 0 0 1 2-2Z M9 8h6M9 12h6M9 16h3" />,
    chart: <path d="M4 20h16M7 20v-7M12 20V6M17 20v-4" />,
    gear: <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M19.4 12a7.4 7.4 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7.3 7.3 0 0 0-2.3-1.3L14.3 2H9.7l-.4 2.5a7.3 7.3 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.6l-2 1.5 2 3.4 2.3-1a7.3 7.3 0 0 0 2.3 1.3l.4 2.5h4.6l.4-2.5a7.3 7.3 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.06-.4.1-.86.1-1.3Z" />,
    plus: <path d="M12 5v14M5 12h14" />,
    back: <path d="M15 5l-7 7 7 7" />,
    search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-3.5-3.5" />,
    share: <path d="M12 14V4m0 0L8.5 7.5M12 4l3.5 3.5M5 12.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6.5" />,
    download: <path d="M12 4v11m0 0-3.8-3.8M12 15l3.8-3.8M5 19h14" />,
    image: <path d="M4 5h16v14H4zM4 16l4.5-4.5 3 3L16 10l4 4M9 9.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z" />,
    pdf: <path d="M7 3h7l4 4v14H7zM14 3v4h4M9.5 13.5h1a1.2 1.2 0 0 0 0-2.4h-1V17M14 11h2m-2 0v6m0-3h1.6" />,
    trash: <path d="M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-9 0 1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13" />,
    edit: <path d="M5 19h3l9.5-9.5a1.5 1.5 0 0 0 0-2.1l-1-1a1.5 1.5 0 0 0-2.1 0L5 16v3ZM13 7l3 3" />,
    check: <path d="M5 12.5l4.5 4.5L19 7" />,
    checkCircle: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12l2.5 2.5L16 9" />,
    user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0" />,
    store: <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5v0a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M6 13v7h12v-7" />,
    phone: <path d="M5 4h3l1.5 4.5L7.5 10a12 12 0 0 0 6 6l1.5-2 4.5 1.5V19a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
    pin: <path d="M12 21s7-5.5 7-11A7 7 0 0 0 5 10c0 5.5 7 11 7 11Z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
    percent: <path d="M6 18 18 6M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
    cash: <path d="M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 9.5v0M18 14.5v0" />,
    calendar: <path d="M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M8.5 13h2M13.5 13h2M8.5 16.5h2" />,
    bell: <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6ZM10 20a2 2 0 0 0 4 0" />,
    logout: <path d="M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 12h9m0 0-3-3m3 3-3 3" />,
    eye: <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
    copy: <path d="M9 9h10v10H9zM5 15V5h10" />,
    whatsapp: <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3Z M8.5 8c-.3 0-.6.1-.8.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.9 4.5 3.9 2.2.8 2.7.7 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3l-1.6-.8c-.2-.1-.4-.1-.6.1l-.7.9c-.1.2-.3.2-.5.1a6 6 0 0 1-1.8-1.1 7 7 0 0 1-1.2-1.6c-.1-.2 0-.3.1-.4l.5-.5c.1-.2.1-.3.2-.5v-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4Z" />,
    telegram: <path d="M21 5 3 11.5l5 1.8M21 5l-2.6 13.5L11 14m10-9-9.5 8.2M11 14l-.1 4.2c.3 0 .5-.1.7-.3L14 15.5" />,
    mail: <path d="M3 6h18v12H3zM3 7l9 6 9-6" />,
    link: <path d="M9.5 14.5l5-5M8 11l-1.5 1.5a3 3 0 0 0 4.2 4.2L12 15M16 13l1.5-1.5a3 3 0 0 0-4.2-4.2L12 9" />,
    sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />,
    clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2" />,
    trendUp: <path d="M4 16l5-5 3 3 8-8m0 0h-5m5 0v5" />,
    chevR: <path d="M9 6l6 6-6 6" />,
    x: <path d="M6 6l12 12M18 6 6 18" />,
    filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={style}>
      {P[name] || null}
    </svg>
  );
}

// ── Brand logo lockup (uses logo asset) ─────────────────────
function Logo({ size = 44, radius = 14 }) {
  return (
    <div className="avatar-ring" style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', flexShrink: 0 }}>
      <img src="assets/logo.png" alt="Dapoer Anden" style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
    </div>
  );
}

// ── Default warung profile (fallback shown until /settings loads) ─
const SETTINGS = {
  nama: 'Dapoer Anden', sejak: 2006,
  alamat: 'Jl. Melati No. 12, Sukajadi, Bandung',
  telp: '0812-3456-7890', email: 'halo@dapoeranden.id',
  pajak: 10, mata: 'Rp',
};

// ── Receipt math (mirrors the server formula; for display only) ─
const subtotalOf = (r) => (r.subtotal != null ? r.subtotal : r.items.reduce((s, i) => s + i.qty * i.price, 0));
const taxOf = (r) => (r.tax != null ? r.tax : Math.round(subtotalOf(r) * r.taxRate / 100));
const totalOf = (r) => (r.total != null ? r.total : subtotalOf(r) + taxOf(r));

// ── Small shared primitives ─────────────────────────────────
function Pill({ tone = 'green', children, style }) {
  const map = {
    green: { background: 'var(--green-soft)', color: 'var(--green-deep)' },
    orange: { background: 'var(--orange-soft)', color: 'var(--orange-deep)' },
    yellow: { background: 'var(--yellow-soft)', color: '#9A6B00' },
    glass: { background: 'rgba(255,255,255,0.22)', color: '#fff' },
  };
  return <span className="pill" style={{ ...map[tone], ...style }}>{children}</span>;
}

function Seg({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o} className={value === o ? 'on' : ''} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

// Topbar used inside screens (custom branded, not the stock iOS nav)
function TopBar({ title, sub, onBack, right }) {
  return (
    <div style={{ padding: 'var(--safe-top) 18px 12px', display: 'flex', alignItems: 'center', gap: 12 }}>
      {onBack && (
        <button className="tap" onClick={onBack} style={{ width: 40, height: 40, borderRadius: 13, border: '1px solid var(--line)',
          background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <Icon name="back" size={20} color={T.ink} />
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 20, fontWeight: 800, color: T.ink, letterSpacing: '-0.02em' }}>{title}</div>
        {sub && <div style={{ fontSize: 12.5, color: T.muted, fontWeight: 500, marginTop: 1 }}>{sub}</div>}
      </div>
      {right}
    </div>
  );
}

// Mini 7-day bar chart
function BarChart({ data, height = 110, color = T.green }) {
  const max = Math.max(...data.map((d) => d.v));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: height + 22 }}>
      {data.map((d, i) => {
        const h = Math.max(8, (d.v / max) * height);
        const last = i === data.length - 1;
        return (
          <div key={d.d} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
            <div style={{ width: '100%', height, display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ width: '100%', height: h, borderRadius: 8,
                background: last ? T.gradWarm : 'linear-gradient(180deg, #B7E0C5, #7CC698)',
                boxShadow: last ? '0 4px 10px rgba(214,95,24,0.3)' : 'none', transition: 'height .5s ease' }} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: last ? T.orangeDeep : T.muted }}>{d.d}</span>
          </div>
        );
      })}
    </div>
  );
}

// Bottom sheet
function Sheet({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

// ── Async data plumbing (shared by all screens) ─────────────
function Spinner({ size = 26, color }) {
  return (
    <div style={{ width: size, height: size, border: '3px solid var(--line-2)', borderTopColor: color || T.green,
      borderRadius: '50%', animation: 'daSpin .8s linear infinite' }} />
  );
}

// Centered spinner that fills the available vertical space.
function Loading({ pad = 80 }) {
  return (
    <div style={{ padding: `${pad}px 0`, display: 'flex', justifyContent: 'center' }}><Spinner /></div>
  );
}

function ErrorBox({ message, onRetry }) {
  return (
    <div style={{ padding: '48px 30px', textAlign: 'center' }}>
      <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--orange-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
        <Icon name="x" size={28} color={T.orangeDeep} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>Gagal memuat</div>
      <div style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>{message || 'Terjadi kesalahan.'}</div>
      {onRetry && <button className="btn btn-sm btn-outline" onClick={onRetry} style={{ marginTop: 16 }}>Coba lagi</button>}
    </div>
  );
}

function EmptyState({ icon = 'receipt', title, sub }) {
  return (
    <div style={{ padding: '54px 30px', textAlign: 'center' }}>
      <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--bg-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
        <Icon name={icon} size={28} color={T.muted} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>{title}</div>
      {sub && <div style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// useAsync(fn, deps) → { data, loading, error, reload }. Ignores stale results.
function useAsync(fn, deps = []) {
  const [state, setState] = React.useState({ data: null, loading: true, error: null });
  const reload = React.useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(fn)
      .then((data) => { if (alive) setState({ data, loading: false, error: null }); })
      .catch((err) => { if (alive) setState({ data: null, loading: false, error: err.message || 'Error' }); });
    return () => { alive = false; };
  }, deps); // eslint-disable-line
  React.useEffect(() => reload(), [reload]);
  return { ...state, reload };
}

// Relative day label for history grouping (Hari Ini / Kemarin / weekday date).
function dayLabel(dateISO) {
  const d = new Date(dateISO);
  const today = new Date();
  const ymd = (x) => x.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
  const y = new Date(today); y.setDate(today.getDate() - 1);
  if (ymd(d) === ymd(today)) return 'Hari Ini';
  if (ymd(d) === ymd(y)) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
}

Object.assign(window, {
  T, rupiah, rupiahShort, Icon, Logo, SETTINGS,
  subtotalOf, taxOf, totalOf, Pill, Seg, TopBar, BarChart, Sheet,
  Spinner, Loading, ErrorBox, EmptyState, useAsync, dayLabel,
});
