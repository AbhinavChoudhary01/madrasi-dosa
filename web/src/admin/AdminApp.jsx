import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUrl, request } from '../api.js';
import { money } from '../format.js';
import {
  Logo, IconReceipt, IconBook, IconCard, IconChart, IconQr, IconSliders, IconLogout,
  IconCash, IconClock, IconFlame, IconSpark, IconInfo,
} from '../icons.jsx';
import { OrdersTab, PaymentsTab, ReportsTab, MenuTab, QrTab, SettingsTab } from './tabs.jsx';
import { NewOrderSheet, EditOrderSheet, AddItemsSheet } from './sheets.jsx';
import { ConfirmDialog } from './dialogs.jsx';

const TOKEN_KEY = 'dineflow_token';

const TABS = [
  { key: 'orders', label: 'Orders', Icon: IconReceipt, sub: 'Live orders from your tables.' },
  { key: 'menu', label: 'Menu', Icon: IconBook, sub: 'Add, edit or hide dishes. Sold-out dishes cannot be ordered.' },
  { key: 'payments', label: 'Payments', Icon: IconCard, sub: 'Track online payments and cash collection.' },
  { key: 'reports', label: 'Reports', Icon: IconChart, sub: 'Total sales, cash collected and top dishes for each day.' },
  { key: 'qr', label: 'Table QR codes', Icon: IconQr, sub: 'Print a QR code for each table. Customers scan it to open the menu.' },
  { key: 'settings', label: 'Restaurant', Icon: IconSliders, sub: 'Name, contact details and number of tables.' },
];

function LoginScreen({ msg, onLoggedIn }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(msg || '');

  useEffect(() => { setErr(msg || ''); }, [msg]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await request('/api/admin/login', { method: 'POST', body: { password } });
      localStorage.setItem(TOKEN_KEY, res.token);
      onLoggedIn(res.token);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <Logo size={56} />
        <h1 className="gold-text">Madrasi Dosa</h1>
        <p>Owner dashboard. Log in to manage orders, menu, payments and sales.</p>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} placeholder="Enter admin password" autoComplete="current-password" required onChange={e => setPassword(e.target.value)} />
        </label>
        {err && <div className="login-error">{err}</div>}
        <button className="btn btn-gold btn-block" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <div className="login-hint">Demo password: <b>admin123</b> (change it with the ADMIN_PASSWORD setting)</div>
      </form>
    </div>
  );
}

function StatsRow({ stats }) {
  if (!stats) return null;
  const top = stats.topItems?.[0];
  return (
    <div className="stat-grid">
      <div className="stat-card">
        <div className="stat-head"><span className="stat-label">Live orders</span><span className="stat-ico"><IconReceipt size={17} /></span></div>
        <div className="stat-val">{stats.live}</div>
        <div className="stat-sub">Waiting or cooking now</div>
      </div>
      <div className="stat-card green">
        <div className="stat-head"><span className="stat-label">Sales today (paid)</span><span className="stat-ico"><IconCash size={17} /></span></div>
        <div className="stat-val">{money(stats.paidRevenue)}</div>
        <div className="stat-sub">{stats.ordersToday} order{stats.ordersToday === 1 ? '' : 's'} today</div>
      </div>
      <div className="stat-card orange">
        <div className="stat-head"><span className="stat-label">Payments pending</span><span className="stat-ico"><IconClock size={17} /></span></div>
        <div className="stat-val">{money(stats.pendingAmount)}</div>
        <div className="stat-sub">Cash to collect at counter</div>
      </div>
      <div className="stat-card red">
        <div className="stat-head"><span className="stat-label">Top seller today</span><span className="stat-ico"><IconFlame size={17} /></span></div>
        <div className="stat-val" style={{ fontSize: top ? 20 : 27 }}>{top ? top.name : '—'}</div>
        <div className="stat-sub">{top ? `${top.qty} sold · ${money(top.revenue)}` : 'No orders yet'}</div>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [booted, setBooted] = useState(false);
  const [loginMsg, setLoginMsg] = useState('');
  const [settings, setSettings] = useState(null);
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('orders');
  const [orderFilter, setOrderFilter] = useState('live');
  const [payFilter, setPayFilter] = useState('all');
  const [reportDays, setReportDays] = useState(14);
  const [report, setReport] = useState(null);
  const [sheet, setSheet] = useState(null); // {type:'new'} | {type:'edit', order} | {type:'add', order}
  const [confirmBox, setConfirmBox] = useState(null); // {title, text, okLabel, onOk}
  const [toast, setToast] = useState(null);

  const toastTimer = useRef(null);
  const tabRef = useRef(tab);
  const reportDaysRef = useRef(reportDays);
  tabRef.current = tab;
  reportDaysRef.current = reportDays;

  function showToast(msg) {
    setToast({ msg, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }

  // Ends the session on the server (the owner is closing shop) and clears the saved login.
  const logout = useCallback((msg = '') => {
    const old = localStorage.getItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    if (old) {
      fetch(apiUrl('/api/admin/logout'), { method: 'POST', headers: { 'x-admin-token': old } }).catch(() => {});
    }
    setToken('');
    setSettings(null);
    setStats(null);
    setOrders([]);
    setReport(null);
    setSheet(null);
    setLoginMsg(msg);
    setBooted(true);
  }, []);

  // Every admin call goes through here, so an ended session sends the owner to the login screen.
  const call = useCallback(async (path, opts = {}) => {
    try {
      return await request(path, { ...opts, token });
    } catch (err) {
      if (err.status === 401) logout('Your session ended. Please log in again.');
      throw err;
    }
  }, [token, logout]);

  /* ---------- Load the dashboard when a login is present ---------- */
  useEffect(() => {
    if (!token) { setBooted(true); return; }
    let alive = true;
    setBooted(false);
    (async () => {
      try {
        const [s, st, o] = await Promise.all([
          call('/api/admin/settings'),
          call('/api/admin/stats'),
          call('/api/admin/orders'),
        ]);
        if (!alive) return;
        setSettings(s);
        setStats(st);
        setOrders(o);
      } catch (e) {
        if (alive && e.status !== 401) showToast(e.message);
      }
      if (alive) setBooted(true);
    })();
    return () => { alive = false; };
  }, [token, call]);

  /* ---------- Auto refresh every 5 seconds ---------- */
  const refreshCore = useCallback(async () => {
    try {
      const [st, o] = await Promise.all([call('/api/admin/stats'), call('/api/admin/orders')]);
      setStats(st);
      setOrders(o);
      if (tabRef.current === 'reports') {
        const rep = await call('/api/admin/reports/daily?days=' + reportDaysRef.current);
        setReport(rep);
      }
    } catch { /* the next tick will try again */ }
  }, [call]);

  useEffect(() => {
    if (!token) return;
    const t = setInterval(() => { if (!document.hidden) refreshCore(); }, 5000);
    return () => clearInterval(t);
  }, [token, refreshCore]);

  /* ---------- Daily report for the Reports tab ---------- */
  useEffect(() => {
    if (tab !== 'reports' || !token) return;
    let alive = true;
    call('/api/admin/reports/daily?days=' + reportDays)
      .then(r => { if (alive) setReport(r); })
      .catch(() => {});
    return () => { alive = false; };
  }, [tab, reportDays, token, call]);

  /* ---------- Order actions ---------- */
  async function updateOrder(id, patch) {
    const updated = await call('/api/admin/orders/' + id, { method: 'PATCH', body: patch });
    setOrders(list => list.map(o => (o.id === id ? updated : o)));
    call('/api/admin/stats').then(setStats).catch(() => {});
    return updated;
  }

  async function refreshOrders() {
    try {
      const [st, o] = await Promise.all([call('/api/admin/stats'), call('/api/admin/orders')]);
      setStats(st);
      setOrders(o);
    } catch { /* keep the current view */ }
  }

  const handleAdvance = async (o, to) => {
    try { await updateOrder(o.id, { status: to }); } catch (e) { showToast(e.message); }
  };
  const handlePaid = async o => {
    try { await updateOrder(o.id, { paymentStatus: 'paid' }); } catch (e) { showToast(e.message); }
  };
  const handleCancel = o => {
    setConfirmBox({
      title: `Cancel order #${o.number}?`,
      text: `Table ${o.table} · ${money(o.total)}. The kitchen will stop preparing it, and it will not count in sales.`,
      okLabel: 'Cancel order',
      onOk: async () => {
        try { await updateOrder(o.id, { status: 'cancelled' }); } catch (e) { showToast(e.message); }
        setConfirmBox(null);
      },
    });
  };

  const handleNewDone = order => {
    setSheet(null);
    showToast(`Order #${order.number} placed for Table ${order.table}.`);
    setTab('orders');
    setOrderFilter('live');
    refreshOrders();
  };

  async function handleEditSave(id, patch) {
    try {
      const o = await updateOrder(id, patch);
      setSheet(null);
      showToast(`Order #${o.number} updated.`);
      return true;
    } catch (e) {
      showToast(e.message);
      return false;
    }
  }

  const handleAddDone = updated => {
    setSheet(null);
    showToast(`Added to order #${updated.number}. New total ${money(updated.total)}.`);
    refreshOrders();
  };

  /* ---------- Screens ---------- */
  if (!token) return <LoginScreen msg={loginMsg} onLoggedIn={t => { setLoginMsg(''); setToken(t); }} />;

  if (!booted || !settings) {
    return <div className="splash"><Logo size={58} /></div>;
  }

  const current = TABS.find(t => t.key === tab) || TABS[0];

  return (
    <div className="admin">
      <aside className="side">
        <div className="side-brand">
          <Logo size={40} />
          <div>
            <b className="gold-text">Madrasi Dosa</b>
            <small>{settings.name === 'Madrasi Dosa' ? 'Owner dashboard' : settings.name}</small>
          </div>
        </div>
        {TABS.map(({ key, label, Icon }) => (
          <button key={key} className={`nav-item ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            <Icon size={19} /> {label}
          </button>
        ))}
        <div className="side-spacer" />
        <button className="nav-item logout" onClick={() => logout('')}><IconLogout size={19} /> Log out</button>
      </aside>

      <main className="main">
        <div className="top-row">
          <div className="page-title">
            <h2>{current.label}</h2>
            <p>{current.sub}</p>
          </div>
          <span className="live-pill"><i /> Auto-refreshing</span>
        </div>

        <StatsRow stats={stats} />

        {tab === 'orders' && (
          <OrdersTab
            orders={orders}
            settings={settings}
            filter={orderFilter}
            setFilter={setOrderFilter}
            onAdvance={handleAdvance}
            onPaid={handlePaid}
            onCancel={handleCancel}
            onEdit={o => setSheet({ type: 'edit', order: o })}
            onAddItems={o => setSheet({ type: 'add', order: o })}
            onNew={() => setSheet({ type: 'new' })}
          />
        )}
        {tab === 'payments' && (
          <PaymentsTab orders={orders} settings={settings} filter={payFilter} setFilter={setPayFilter} onPaid={handlePaid} />
        )}
        {tab === 'reports' && (
          <ReportsTab
            report={report}
            days={reportDays}
            setDays={d => { setReportDays(d); setReport(null); }}
          />
        )}
        {tab === 'menu' && <MenuTab call={call} onToast={showToast} />}
        {tab === 'qr' && <QrTab call={call} onToast={showToast} />}
        {tab === 'settings' && (
          <SettingsTab
            settings={settings}
            call={call}
            onToast={showToast}
            onSaved={updated => setSettings(updated)}
          />
        )}

        {sheet?.type === 'new' && (
          <NewOrderSheet settings={settings} call={call} onClose={() => setSheet(null)} onDone={handleNewDone} />
        )}
        {sheet?.type === 'edit' && (
          <EditOrderSheet order={sheet.order} settings={settings} onClose={() => setSheet(null)} onSave={handleEditSave} />
        )}
        {sheet?.type === 'add' && (
          <AddItemsSheet order={sheet.order} call={call} onClose={() => setSheet(null)} onDone={handleAddDone} />
        )}
      </main>

      {confirmBox && (
        <ConfirmDialog
          title={confirmBox.title}
          text={confirmBox.text}
          okLabel={confirmBox.okLabel}
          onOk={confirmBox.onOk}
          onClose={() => setConfirmBox(null)}
        />
      )}

      {toast && <div className="toast" key={toast.id}>{toast.msg}</div>}
    </div>
  );
}
