import { useEffect, useState } from 'react';
import { money, timeStr, dateStr, isToday, dayKey, dayLabel, PAY_LABELS, STATUS_LABELS } from '../format.js';
import { ConfirmDialog } from './dialogs.jsx';
import {
  IconPlus, IconMinus, IconCheck, IconX, IconEdit, IconTrash, IconRefresh, IconDownload, IconCash,
  IconClock, IconUser, IconTable, IconReceipt, IconInfo, IconFlame, IconArrowRight, IconCard,
} from '../icons.jsx';

const NEXT_ACTION = {
  placed: { to: 'preparing', label: 'Start preparing' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'served', label: 'Mark served' },
};

const isLive = o => ['placed', 'preparing', 'ready'].includes(o.status);

function statusBadgeClass(s) {
  if (s === 'ready') return 'badge-green';
  if (s === 'served') return 'badge-grey';
  if (s === 'cancelled') return 'badge-red';
  return 'badge-gold';
}

/* =========================================================
   ORDERS
   ========================================================= */

export function OrdersTab({ orders, settings, filter, setFilter, onAdvance, onPaid, onCancel, onEdit, onAddItems, onNew }) {
  const tz = settings.timezone;
  const list = orders.filter(o => {
    if (filter === 'live') return isLive(o);
    if (filter === 'today') return isToday(o.createdAt, tz);
    if (filter === 'done') return ['served', 'cancelled'].includes(o.status);
    return true;
  });
  const filters = [['live', 'Live'], ['today', 'Today'], ['done', 'Completed & cancelled'], ['all', 'All']];
  const liveCount = orders.filter(isLive).length;

  return (
    <>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {filters.map(([k, label]) => (
          <button key={k} className={`pill ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>
            {label}{k === 'live' ? ` (${liveCount})` : ''}
          </button>
        ))}
        <button className="btn btn-gold btn-sm push-right" onClick={onNew}>
          <IconPlus size={15} /> New order
        </button>
      </div>

      {list.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            <div className="big">{filter === 'live' ? <IconCheck size={28} /> : <IconReceipt size={28} />}</div>
            <b>{filter === 'live' ? 'No live orders right now' : 'No orders in this view'}</b>
            {filter === 'live' ? 'New orders will appear here automatically.' : 'Try another filter.'}
          </div>
        </div>
      ) : (
        <div className="order-grid">
          {list.map(o => {
            const next = NEXT_ACTION[o.status];
            const done = o.status === 'cancelled';
            return (
              <article key={o.id} className={`order-card st-${o.status}`}>
                <div className="o-head">
                  <div>
                    <div className="o-title">#{o.number} · Table {o.table}</div>
                    <div className="o-meta">
                      {isToday(o.createdAt, tz) ? 'Today' : dateStr(o.createdAt, tz)} at {timeStr(o.createdAt, tz)}
                      {o.customerName ? ` · ${o.customerName}` : ''}
                    </div>
                  </div>
                  <span className={`badge ${statusBadgeClass(o.status)}`}>{STATUS_LABELS[o.status]}</span>
                </div>

                <div className="o-items">
                  {o.items.map((it, i) => (
                    <div className="o-item" key={i}>
                      <span>{it.name} × {it.qty}</span>
                      <span>{money(it.price * it.qty)}</span>
                    </div>
                  ))}
                </div>
                <div className="o-total"><span>Total</span><b>{money(o.total)}</b></div>

                <div className="o-badges">
                  <span className={`badge ${o.paymentStatus === 'paid' ? 'badge-green' : 'badge-gold'}`}>
                    {o.paymentStatus === 'paid' ? 'Paid' : 'Payment pending'} · {PAY_LABELS[o.paymentMethod]}
                  </span>
                  {o.source === 'counter' && <span className="badge badge-grey">Taken by staff</span>}
                </div>

                <div className="o-actions">
                  {next && !done && (
                    <button className="btn btn-green btn-sm" onClick={() => onAdvance(o, next.to)}>
                      {next.label} <IconArrowRight size={14} />
                    </button>
                  )}
                  {o.paymentStatus === 'pending' && !done && (
                    <button className="btn btn-gold btn-sm" onClick={() => onPaid(o)}><IconCash size={14} /> Mark paid</button>
                  )}
                  {!done && (
                    <>
                      <button className="btn btn-soft btn-sm" onClick={() => onAddItems(o)}><IconPlus size={14} /> Add items</button>
                      <button className="btn btn-soft btn-sm" onClick={() => onEdit(o)}><IconEdit size={14} /> Edit</button>
                      {isLive(o) && <button className="btn btn-danger btn-sm" onClick={() => onCancel(o)}><IconX size={14} /> Cancel</button>}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

/* =========================================================
   PAYMENTS
   ========================================================= */

export function PaymentsTab({ orders, settings, filter, setFilter, onPaid }) {
  const tz = settings.timezone;
  const list = orders.filter(o => {
    if (o.status === 'cancelled') return false;
    if (filter === 'paid') return o.paymentStatus === 'paid';
    if (filter === 'pending') return o.paymentStatus === 'pending';
    return true;
  });
  const paid = list.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0);
  const due = list.filter(o => o.paymentStatus === 'pending').reduce((s, o) => s + o.total, 0);

  return (
    <>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {[['all', 'All payments'], ['paid', 'Paid'], ['pending', 'Pending']].map(([k, label]) => (
          <button key={k} className={`pill ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3><IconCard size={20} /> Payments</h3>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>
            Collected: <b style={{ color: '#7fdcab' }}>{money(paid)}</b> · Pending: <b style={{ color: '#ffc77a' }}>{money(due)}</b>
          </span>
        </div>

        {list.length === 0 ? (
          <div className="empty-state">
            <div className="big"><IconCard size={28} /></div>
            <b>No payments in this view yet</b>
            Payments show up when orders come in.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>When</th><th>Table</th><th>Method</th><th>Amount</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {list.map(o => (
                  <tr key={o.id}>
                    <td><b>#{o.number}</b></td>
                    <td>{isToday(o.createdAt, tz) ? 'Today' : dateStr(o.createdAt, tz)} {timeStr(o.createdAt, tz)}</td>
                    <td>Table {o.table}</td>
                    <td>{PAY_LABELS[o.paymentMethod]}</td>
                    <td><b style={{ color: 'var(--gold)' }}>{money(o.total)}</b></td>
                    <td>
                      <span className={`badge ${o.paymentStatus === 'paid' ? 'badge-green' : 'badge-gold'}`}>
                        {o.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      {o.paymentStatus === 'pending' && (
                        <button className="btn btn-gold btn-sm" onClick={() => onPaid(o)}>Mark paid</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* =========================================================
   REPORTS (daily sales)
   ========================================================= */

export function ReportsTab({ report, days, setDays }) {
  const ranges = [[7, 'Last 7 days'], [14, 'Last 14 days'], [30, 'Last 30 days']];

  if (!report) {
    return (
      <>
        <div className="pill-row" style={{ marginBottom: 14 }}>
          {ranges.map(([d, label]) => (
            <button key={d} className={`pill ${days === d ? 'active' : ''}`} onClick={() => setDays(d)}>{label}</button>
          ))}
        </div>
        <div className="panel"><div className="empty-state">Loading the report…</div></div>
      </>
    );
  }

  const tKey = dayKey(new Date(), report.timezone);
  const sum = report.report.reduce((t, d) => ({
    sales: t.sales + d.totalSales, orders: t.orders + d.orders,
    cash: t.cash + d.cashCollected, online: t.online + d.onlineCollected, due: t.due + d.pendingAmount,
  }), { sales: 0, orders: 0, cash: 0, online: 0, due: 0 });

  return (
    <>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {ranges.map(([d, label]) => (
          <button key={d} className={`pill ${days === d ? 'active' : ''}`} onClick={() => setDays(d)}>{label}</button>
        ))}
      </div>

      <div className="panel" style={{ marginBottom: 14 }}>
        <div className="panel-head">
          <h3><IconFlame size={20} /> Last {report.days} days</h3>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>{sum.orders} order{sum.orders === 1 ? '' : 's'}</span>
        </div>
        <div className="day-stats">
          <div className="day-stat"><div className="l">Total sales</div><div className="v">{money(sum.sales)}</div></div>
          <div className="day-stat cash"><div className="l">Cash collected</div><div className="v">{money(sum.cash)}</div></div>
          <div className="day-stat online"><div className="l">Online paid</div><div className="v">{money(sum.online)}</div></div>
          <div className="day-stat due"><div className="l">Payment pending</div><div className="v">{money(sum.due)}</div></div>
        </div>
        <p className="panel-note">
          Total sales counts all orders except cancelled ones. Cash collected counts cash orders marked as paid. Online paid counts UPI and card orders.
        </p>
      </div>

      {report.report.map(d => (
        <div className="report-day" key={d.date}>
          <div className="report-day-head">
            <h3>
              {dayLabel(d.date)}
              {d.date === tKey && <span className="badge badge-gold">Today</span>}
            </h3>
            <span className="ocount">{d.orders > 0 ? `${d.orders} order${d.orders === 1 ? '' : 's'}` : 'No orders'}</span>
          </div>
          {d.orders > 0 ? (
            <>
              <div className="day-stats">
                <div className="day-stat"><div className="l">Total sales</div><div className="v">{money(d.totalSales)}</div></div>
                <div className="day-stat cash"><div className="l">Cash collected</div><div className="v">{money(d.cashCollected)}</div></div>
                <div className="day-stat online"><div className="l">Online paid</div><div className="v">{money(d.onlineCollected)}</div></div>
                <div className="day-stat due"><div className="l">Payment pending</div><div className="v">{money(d.pendingAmount)}</div></div>
              </div>
              <div className="section-label">Top dishes</div>
              <div className="top-list">
                {d.topDishes.map((t, i) => (
                  <div className="top-item" key={t.name}>
                    <span className="top-rank">{i + 1}</span>
                    <span className="name">{t.name}</span>
                    <span className="meta">{t.qty} sold · {money(t.revenue)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>No orders were placed on this day.</div>
          )}
        </div>
      ))}
    </>
  );
}

/* =========================================================
   MENU MANAGEMENT
   ========================================================= */

const EMPTY_FORM = { emoji: '🍽️', name: '', price: '', category: 'Dosa', description: '', available: true };

export function MenuTab({ call, onToast }) {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [newCat, setNewCat] = useState(false);
  const [delTarget, setDelTarget] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function load() {
    try {
      const list = await call('/api/admin/menu');
      setItems(list);
      const cs = [...new Set(list.map(m => m.category))];
      setForm(f => ({ ...f, category: cs.includes(f.category) ? f.category : (cs[0] || 'Dosa') }));
    } catch (e) {
      onToast(e.message);
    }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function setField(key, value) { setForm(f => ({ ...f, [key]: value })); }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const category = form.category.trim();
    if (!category) { setErr('Pick a category or type a new one.'); return; }
    setBusy(true);
    const payload = {
      emoji: form.emoji.trim() || '🍽️',
      name: form.name.trim(),
      price: Number(form.price),
      category,
      description: form.description.trim(),
      available: form.available,
    };
    try {
      if (editingId) {
        await call('/api/admin/menu/' + editingId, { method: 'PATCH', body: payload });
        onToast('Item updated.');
      } else {
        await call('/api/admin/menu', { method: 'POST', body: payload });
        onToast('Item added to the menu.');
      }
      setEditingId(null);
      setNewCat(false);
      setForm({ ...EMPTY_FORM, category });
      await load();
    } catch (e2) {
      setErr(e2.message);
    }
    setBusy(false);
  }

  function startEdit(m) {
    setEditingId(m.id);
    const catsNow = [...new Set((items || []).map(x => x.category))];
    setNewCat(!catsNow.includes(m.category));
    setForm({ emoji: m.emoji || '🍽️', name: m.name, price: String(m.price), category: m.category, description: m.description || '', available: m.available });
    setErr('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setNewCat(false);
    setErr('');
    setForm(f => ({ ...EMPTY_FORM, category: f.category || 'Dosa' }));
  }

  async function toggle(m) {
    try {
      await call('/api/admin/menu/' + m.id, { method: 'PATCH', body: { available: !m.available } });
      onToast(m.available ? `${m.name} is now sold out.` : `${m.name} is available again.`);
      await load();
    } catch (e) { onToast(e.message); }
  }

  async function confirmDelete() {
    const m = delTarget;
    if (!m) return;
    setDelBusy(true);
    try {
      await call('/api/admin/menu/' + m.id, { method: 'DELETE' });
      if (editingId === m.id) resetForm();
      setDelTarget(null);
      onToast(`"${m.name}" deleted from the menu.`);
      await load();
    } catch (e) {
      onToast(e.message);
    }
    setDelBusy(false);
  }

  const cats = [...new Set((items || []).map(m => m.category))];
  const list = items || [];

  return (
    <>
    <div className="menu-admin">
      <div className="panel">
        <div className="panel-head">
          <h3>{editingId ? <><IconEdit size={19} /> Edit item</> : <><IconPlus size={19} /> Add new item</>}</h3>
          {editingId && (
            <button className="btn btn-soft btn-sm" onClick={resetForm}>Cancel edit</button>
          )}
        </div>
        <form onSubmit={submit}>
          <div className="form-row">
            <label className="field"><span>Emoji</span><input value={form.emoji} maxLength={4} onChange={e => setField('emoji', e.target.value)} /></label>
            <label className="field"><span>Price (₹)</span><input type="number" min="0" step="1" required value={form.price} placeholder="90" onChange={e => setField('price', e.target.value)} /></label>
          </div>
          <label className="field"><span>Name</span><input required maxLength={60} value={form.name} placeholder="e.g. Podi Dosa" onChange={e => setField('name', e.target.value)} /></label>
          <div className="field">
            <span>Category — tap one</span>
            <div className="pill-row">
              {cats.map(c => (
                <button
                  key={c}
                  type="button"
                  className={`pill ${!newCat && form.category === c ? 'active' : ''}`}
                  onClick={() => { setNewCat(false); setField('category', c); }}
                >
                  {c}
                </button>
              ))}
              <button
                type="button"
                className={`pill ${newCat ? 'active' : ''}`}
                onClick={() => { setNewCat(true); if (cats.includes(form.category)) setField('category', ''); }}
              >
                <IconPlus size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} /> New category
              </button>
            </div>
            {newCat && (
              <input
                style={{ marginTop: 9 }}
                maxLength={30}
                autoFocus
                value={form.category}
                placeholder="Type a new category, e.g. Desserts"
                onChange={e => setField('category', e.target.value)}
              />
            )}
            {!newCat && !form.category && (
              <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '7px 0 0' }}>Tap a category above or choose New category.</p>
            )}
          </div>
          <label className="field"><span>Description</span><textarea rows={2} maxLength={200} value={form.description} placeholder="Short description shown to customers" onChange={e => setField('description', e.target.value)} /></label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, margin: '2px 0 14px', fontSize: 13.5, color: 'var(--muted)' }}>
            <input type="checkbox" checked={form.available} onChange={e => setField('available', e.target.checked)} />
            Available for ordering
          </label>
          {err && <p style={{ color: '#ff948b', fontSize: 13, margin: '0 0 10px' }}>{err}</p>}
          <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add item to menu'}
          </button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3><IconFlame size={20} /> Menu items ({list.length})</h3>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Customers see changes on their next menu refresh.</span>
        </div>
        {items === null ? (
          <div className="empty-state">Loading the menu…</div>
        ) : list.length === 0 ? (
          <div className="empty-state"><div className="big"><IconFlame size={28} /></div><b>No menu items yet</b>Add your first dish on the left.</div>
        ) : (
          <div className="item-list">
            {list.map(m => (
              <div key={m.id} className={`item-card ${m.available ? '' : 'off'}`}>
                <div className="item-emoji">{m.emoji || '🍽️'}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="item-name">{m.name}</div>
                  <div className="item-meta">{m.category} · <b>{money(m.price)}</b></div>
                  <div className="item-desc">{m.description || 'No description'}</div>
                  <div className="item-actions">
                    <button className="btn btn-soft btn-sm" onClick={() => toggle(m)}>{m.available ? 'Mark sold out' : 'Mark available'}</button>
                    <button className="btn btn-soft btn-sm" onClick={() => startEdit(m)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDelTarget(m)}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    {delTarget && (
      <ConfirmDialog
        title={`Delete "${delTarget.name}"?`}
        text="It will be removed from the menu for customers. Past orders keep their record."
        okLabel="Delete item"
        busy={delBusy}
        busyLabel="Deleting…"
        onOk={confirmDelete}
        onClose={() => { if (!delBusy) setDelTarget(null); }}
      />
    )}
    </>
  );
}

/* =========================================================
   TABLE QR CODES
   ========================================================= */

export function QrTab({ call, onToast }) {
  const [data, setData] = useState(null);

  async function load() {
    setData(null);
    try {
      setData(await call('/api/admin/qrcodes'));
    } catch (e) {
      onToast(e.message);
      setData({ base: '', needsPublicUrl: false, qrs: [] });
    }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const qrs = data?.qrs || [];

  return (
    <div className="panel">
      <div className="panel-head">
        <h3><IconTable size={20} /> Table QR codes</h3>
        <button className="btn btn-soft btn-sm" onClick={load}><IconRefresh size={14} /> Refresh link</button>
      </div>
      {data === null ? (
        <div className="empty-state">Loading QR codes…</div>
      ) : qrs.length === 0 ? (
        <div className="empty-state"><div className="big"><IconTable size={28} /></div><b>No QR codes</b>Try Refresh link.</div>
      ) : (
        <>
          {data.needsPublicUrl && (
            <div className="note-box warn" style={{ marginBottom: 14 }}>
              <IconInfo size={15} />
              <span>
                These QR codes point to <b>{data.base}</b>. That is a preview address, so it opens only on this screen and not on a customer's phone.
                To let customers scan and order, host the app on a public web address, put that address in <b>PUBLIC_URL</b> in the .env file, start the app again, then tap <b>Refresh link</b> and download the QR codes again.
              </span>
            </div>
          )}
          <p className="panel-note" style={{ margin: '0 0 14px' }}>
            Print each card and place it on the matching table. The link opens the menu with the table already selected.
          </p>
          <div className="qr-grid">
            {qrs.map(q => (
              <div className="qr-card" key={q.table}>
                <img src={q.dataUrl} alt={`QR code for Table ${q.table}`} />
                <div className="tname">Table {q.table}</div>
                <div className="qr-url">{q.url}</div>
                <a href={q.dataUrl} download={`madrasi-dosa-table-${q.table}.png`}>
                  <IconDownload size={14} /> Download PNG
                </a>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* =========================================================
   RESTAURANT SETTINGS
   ========================================================= */

export function SettingsTab({ settings, call, onToast, onSaved }) {
  const [form, setForm] = useState({
    name: settings.name || '', tagline: settings.tagline || '', phone: settings.phone || '',
    address: settings.address || '', tables: settings.tables ?? 8,
  });
  const [busy, setBusy] = useState(false);

  function setField(key, value) { setForm(f => ({ ...f, [key]: value })); }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await call('/api/admin/settings', {
        method: 'PATCH',
        body: { ...form, tables: Number(form.tables) },
      });
      onSaved(updated);
      onToast('Restaurant details saved.');
    } catch (e2) {
      onToast(e2.message);
    }
    setBusy(false);
  }

  return (
    <div className="panel" style={{ maxWidth: 580 }}>
      <div className="panel-head"><h3><IconUser size={20} /> Restaurant information</h3></div>
      <form onSubmit={submit}>
        <label className="field"><span>Restaurant name</span><input required maxLength={60} value={form.name} onChange={e => setField('name', e.target.value)} /></label>
        <label className="field"><span>Tagline</span><input maxLength={140} value={form.tagline} onChange={e => setField('tagline', e.target.value)} /></label>
        <div className="form-row">
          <label className="field"><span>Phone</span><input maxLength={30} value={form.phone} onChange={e => setField('phone', e.target.value)} /></label>
          <label className="field"><span>Number of tables</span><input type="number" min="1" max="100" required value={form.tables} onChange={e => setField('tables', e.target.value)} /></label>
        </div>
        <label className="field"><span>Address</span><input maxLength={160} value={form.address} onChange={e => setField('address', e.target.value)} /></label>
        <button className="btn btn-gold btn-block" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save restaurant details'}</button>
      </form>
      <p className="panel-note">When you change the number of tables, open “Table QR codes” again to get the new codes.</p>
    </div>
  );
}

/* Small shared helper used by Orders/Reports empty states */
export function InfoLine({ children }) {
  return <p className="panel-note"><IconInfo size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />{children}</p>;
}

export { IconClock };
