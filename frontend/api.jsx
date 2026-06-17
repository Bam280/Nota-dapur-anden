// api.jsx — thin client for the Dapur Anden backend.
// Plain script (no JSX) so it runs before the Babel-compiled screens and
// exposes `window.API`. Default base is same-origin ('') because the backend
// serves this page; override with ?api=http://host:port or window.DA_API_BASE.
(function () {
  const qsApi = new URLSearchParams(location.search).get('api');
  const fileMode = location.protocol === 'file:';
  const API_BASE =
    window.DA_API_BASE ||
    qsApi ||
    localStorage.getItem('da_api_base') ||
    (fileMode ? 'http://localhost:4000' : '');
  if (qsApi) localStorage.setItem('da_api_base', qsApi);

  const TOKEN_KEY = 'da_token';
  const getToken = () => localStorage.getItem(TOKEN_KEY);
  const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

  async function call(method, path, opts = {}) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    let payload;
    if (opts.isForm) {
      payload = opts.body; // browser sets multipart boundary
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(API_BASE + path, { method, headers, body: payload });
    } catch (e) {
      throw new Error('Tidak bisa terhubung ke server. Pastikan backend berjalan.');
    }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : null;
    if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register') {
      setToken(null); // token expired/invalid — drop it
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // Map an API receipt onto the shape the existing UI components expect.
  function normReceipt(r) {
    return {
      dbId: r.id,
      id: r.invoiceNo,
      cust: r.customer || '',
      dateISO: r.issuedAt,
      paid: r.paymentMethod || 'Tunai',
      taxRate: r.taxRate,
      subtotal: r.subtotal,
      tax: r.taxAmount,
      total: r.total,
      items: (r.items || []).map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
    };
  }

  const API = {
    base: API_BASE,
    isAuthed: () => !!getToken(),
    pdfUrl: (dbId) => API_BASE + '/receipts/' + dbId + '/pdf',
    async pdfBlob(dbId) {
      const headers = {};
      const token = getToken();
      if (token) headers.Authorization = 'Bearer ' + token;
      const res = await fetch(API_BASE + '/receipts/' + dbId + '/pdf', { headers });
      if (!res.ok) throw new Error('Gagal membuat PDF');
      return res.blob();
    },

    // ── Auth ──
    async register(body) { const d = await call('POST', '/auth/register', { body }); setToken(d.token); return d.user; },
    async login(body) { const d = await call('POST', '/auth/login', { body }); setToken(d.token); return d.user; },
    async me() { return (await call('GET', '/auth/me')).user; },
    logout() { setToken(null); },
    forgotPassword(email) { return call('POST', '/auth/forgot-password', { body: { email } }); },

    // ── Dashboard ──
    dashboard(tz) { return call('GET', '/dashboard' + (tz != null ? '?tz=' + tz : '')); },
    report(period) { return call('GET', '/dashboard/report?period=' + (period || 'month')); },

    // ── Receipts ──
    async listReceipts(params = {}) {
      const q = new URLSearchParams();
      if (params.search) q.set('search', params.search);
      if (params.limit) q.set('limit', params.limit);
      if (params.offset) q.set('offset', params.offset);
      const qs = q.toString();
      const d = await call('GET', '/receipts' + (qs ? '?' + qs : ''));
      return { total: d.total, receipts: d.receipts.map(normReceipt) };
    },
    async getReceipt(dbId) { return normReceipt(await call('GET', '/receipts/' + dbId)); },
    async createReceipt(body) { return normReceipt(await call('POST', '/receipts', { body })); },
    async updateReceipt(dbId, body) { return normReceipt(await call('PUT', '/receipts/' + dbId, { body })); },
    deleteReceipt(dbId) { return call('DELETE', '/receipts/' + dbId); },

    // ── Settings ──
    getSettings() { return call('GET', '/settings'); },
    updateSettings(patch) { return call('PUT', '/settings', { body: patch }); },
    uploadLogo(file) { const fd = new FormData(); fd.append('logo', file); return call('POST', '/settings/logo', { body: fd, isForm: true }); },

    // ── Menu ──
    async getMenu() { return (await call('GET', '/menu')).items; },
    addMenu(name, price) { return call('POST', '/menu', { body: { name, price } }); },

    // ── Admin (platform owner) — all guarded server-side by adminRequired ──
    admin: {
      overview(tz) { return call('GET', '/admin/overview' + (tz != null ? '?tz=' + tz : '')); },
      async users(params = {}) {
        const q = new URLSearchParams();
        if (params.search) q.set('search', params.search);
        if (params.sort) q.set('sort', params.sort);
        const qs = q.toString();
        return (await call('GET', '/admin/users' + (qs ? '?' + qs : ''))).users;
      },
      getUser(id) { return call('GET', '/admin/users/' + id); },
      createUser(body) { return call('POST', '/admin/users', { body }); },
      updateUser(id, patch) { return call('PATCH', '/admin/users/' + id, { body: patch }); },
      setPassword(id, password) { return call('POST', '/admin/users/' + id + '/password', { body: { password } }); },
      deleteUser(id) { return call('DELETE', '/admin/users/' + id); },
      receipts(params = {}) {
        const q = new URLSearchParams();
        if (params.month) q.set('month', params.month);
        if (params.userId) q.set('userId', params.userId);
        if (params.search) q.set('search', params.search);
        if (params.limit) q.set('limit', params.limit);
        if (params.offset) q.set('offset', params.offset);
        const qs = q.toString();
        return call('GET', '/admin/receipts' + (qs ? '?' + qs : ''));
      },
      async receiptMonths() { return (await call('GET', '/admin/receipts/months')).months; },
      config() { return call('GET', '/admin/config'); },
      updateConfig(patch) { return call('PUT', '/admin/config', { body: patch }); },
      applyPpn() { return call('POST', '/admin/config/apply-ppn', { body: {} }); },
    },
  };

  window.API = API;
  window.normReceipt = normReceipt;
})();
