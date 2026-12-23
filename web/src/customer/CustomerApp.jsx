import { useEffect, useMemo, useRef, useState } from 'react';
import { request } from '../api.js';
import { money, timeStr, PAY_LONG } from '../format.js';
import {
  Logo, IconBag, IconPlus, IconMinus, IconX, IconCheck, IconClock, IconTable, IconArrowLeft,
  IconArrowRight, IconReceipt, IconFlame, IconUpi, IconCard, IconCash, IconUser, IconInfo, IconSpark,
} from '../icons.jsx';

const CART_KEY = 'madrasi_cart';
const LAST_ORDER_KEY = 'madrasi_last_order';

const PAY_OPTIONS = [
  { key: 'upi', label: 'UPI', sub: 'Google Pay, PhonePe, Paytm', Icon: IconUpi },
  { key: 'card', label: 'Card', sub: 'Debit or credit card', Icon: IconCard },
  { key: 'cash', label: 'Cash', sub: 'Pay at the counter', Icon: IconCash },
];

const STEPS = [
  { key: 'placed', title: 'Order placed', sub: 'We received your order.' },
  { key: 'preparing', title: 'Preparing', sub: 'The kitchen is making your food.' },
  { key: 'ready', title: 'Ready', sub: 'Your food is ready to serve.' },
  { key: 'served', title: 'Served', sub: 'Enjoy your meal!' },
];

function Sheet({ title, onClose, children }) {
  return (
    <div className="sheet-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><IconX size={17} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DishCard({ dish, qty, onAdd, onInc, onDec }) {
  return (
    <article className={`dish ${dish.available ? '' : 'soldout'}`}>
      <div className="dish-art">{dish.emoji || '🍽️'}</div>
      <div className="dish-info">
        <div className="dish-name">{dish.name} <span className="veg-dot" title="Vegetarian" /></div>
        <div className="dish-desc">{dish.description}</div>
        <div className="dish-row">
          <span className="price">{money(dish.price)}</span>
          {!dish.available ? (
            <span className="badge badge-grey">Sold out</span>
          ) : qty > 0 ? (
            <div className="stepper">
              <button onClick={onDec} aria-label="Remove one"><IconMinus size={15} /></button>
              <span className="qty">{qty}</span>
              <button onClick={onInc} aria-label="Add one"><IconPlus size={15} /></button>
            </div>
          ) : (
            <button className="add-btn" onClick={onAdd}><IconPlus size={14} /> Add</button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function CustomerApp() {
  const [settings, setSettings] = useState(null);
  const [menu, setMenu] = useState([]);
  const [failed, setFailed] = useState(false);
  const [cart, setCart] = useState({});
  const [table, setTable] = useState(null);
  const [category, setCategory] = useState('All');
  const [view, setView] = useState('menu');
  const [sheet, setSheet] = useState(null); // 'cart' | 'table'
  const [order, setOrder] = useState(null);
  const [toast, setToast] = useState(null);
  const [payMethod, setPayMethod] = useState('upi');
  const [customerName, setCustomerName] = useState('');
  const [placing, setPlacing] = useState(false);

  const toastTimer = useRef(null);
  const prevStatus = useRef(null);

  function showToast(msg) {
    setToast({ msg, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }

  /* ---------- Load restaurant, menu, saved cart and last order ---------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [s, m] = await Promise.all([request('/api/settings'), request('/api/menu')]);
        if (!alive) return;
        setSettings(s);
        setMenu(m);

        const params = new URLSearchParams(window.location.search);
        const t = Number(params.get('table'));
        const validTable = Number.isInteger(t) && t >= 1 && t <= s.tables ? t : null;
        setTable(validTable);

        try {
          const saved = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
          const clean = {};
          for (const [id, qty] of Object.entries(saved)) {
            if (m.some(x => x.id === id && x.available) && qty > 0) clean[id] = Math.min(20, qty);
          }
          setCart(clean);
        } catch { /* ignore a broken saved cart */ }

        if (!validTable) {
          const lastId = localStorage.getItem(LAST_ORDER_KEY);
          if (lastId) {
            const o = await request('/api/orders/' + lastId).catch(() => null);
            if (!alive) return;
            if (o && !['served', 'cancelled'].includes(o.status)) {
              setOrder(o);
              setView('track');
            } else if (o) {
              localStorage.removeItem(LAST_ORDER_KEY);
            }
          }
        }
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  /* ---------- Save cart ---------- */
  useEffect(() => {
    if (!settings) return;
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* ignore */ }
  }, [cart, settings]);

  /* ---------- Refresh the menu now and then, so sold-out dishes show up ---------- */
  useEffect(() => {
    if (!settings) return;
    const t = setInterval(() => {
      request('/api/menu').then(setMenu).catch(() => {});
    }, 30000);
    return () => clearInterval(t);
  }, [settings]);

  /* ---------- Follow the live order ---------- */
  useEffect(() => { prevStatus.current = order?.status ?? null; }, [order?.status]);

  useEffect(() => {
    if (!order || ['served', 'cancelled'].includes(order.status)) return;
    const id = order.id;
    const t = setInterval(async () => {
      try {
        const fresh = await request('/api/orders/' + id);
        if (prevStatus.current !== fresh.status) {
          if (fresh.status === 'ready') showToast('Your food is ready! 🎉');
          if (fresh.status === 'cancelled') showToast('Your order was cancelled.');
        }
        setOrder(prev => (prev && prev.id === fresh.id ? fresh : prev));
      } catch { /* try again on the next tick */ }
    }, 4000);
    return () => clearInterval(t);
  }, [order?.id, order?.status]);

  /* ---------- Cart maths ---------- */
  const lines = useMemo(
    () => Object.entries(cart)
      .map(([id, qty]) => {
        const m = menu.find(x => x.id === id);
        return m ? { ...m, qty } : null;
      })
      .filter(Boolean),
    [cart, menu],
  );
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;

  function setQty(id, qty) {
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(20, qty);
      return next;
    });
  }

  function pickTable(n) {
    setTable(n);
    const url = new URL(window.location.href);
    url.searchParams.set('table', n);
    window.history.replaceState(null, '', url);
    setSheet(null);
  }

  async function placeOrder() {
    if (!table) { setSheet('table'); return; }
    setPlacing(true);
    try {
      if (payMethod !== 'cash') await new Promise(r => setTimeout(r, 1000));
      const ord = await request('/api/orders', {
        method: 'POST',
        body: {
          table,
          customerName: customerName.trim(),
          paymentMethod: payMethod,
          items: lines.map(l => ({ id: l.id, qty: l.qty })),
        },
      });
      setCart({});
      setOrder(ord);
      try { localStorage.setItem(LAST_ORDER_KEY, ord.id); } catch { /* ignore */ }
      setCustomerName('');
      setPayMethod('upi');
      setView('track');
      showToast(`Order #${ord.number} placed!`);
    } catch (err) {
      showToast(err.message);
    }
    setPlacing(false);
  }

  function orderMore() {
    setOrder(null);
    try { localStorage.removeItem(LAST_ORDER_KEY); } catch { /* ignore */ }
    setView('menu');
  }

  /* ---------- Early states ---------- */
  if (failed) {
    return (
      <div className="splash">
        <div className="empty-state">
          <div className="big"><IconFlame size={28} /></div>
          <b>Could not load the menu</b>
          Please check your connection and try again.
          <div style={{ marginTop: 16 }}>
            <button className="btn btn-gold" onClick={() => window.location.reload()}>Try again</button>
          </div>
        </div>
      </div>
    );
  }
  if (!settings) {
    return <div className="splash"><Logo size={56} /></div>;
  }

  const cats = ['All', ...new Set(menu.map(m => m.category))];
  const activeCat = cats.includes(category) ? category : 'All';
  const visible = menu.filter(m => activeCat === 'All' || m.category === activeCat);

  return (
    <div className="cust">
      <header className="topbar">
        <div className="brand">
          <Logo size={44} />
          <div>
            <h1 className="gold-text">{settings.name}</h1>
            <p>{settings.tagline || 'Order fresh food from your table'}</p>
          </div>
        </div>
        {order && view !== 'track' && (
          <button className="btn btn-ghost btn-sm" onClick={() => setView('track')}>
            <IconClock size={15} /> Track
          </button>
        )}
      </header>

      {/* ---------------- MENU ---------------- */}
      {view === 'menu' && (
        <section>
          <div className="table-card">
            <div className="tile"><IconTable size={21} /></div>
            <div className="txt">
              <span>Ordering for</span>
              <b>{table ? `Table ${table}` : 'Select your table'}</b>
            </div>
            <button className="btn btn-soft btn-sm" onClick={() => setSheet('table')}>
              {table ? 'Change' : 'Pick table'}
            </button>
          </div>

          <div className="cat-scroll">
            {cats.map(c => (
              <button key={c} className={`cat-tab ${activeCat === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="empty-state">
              <div className="big"><IconFlame size={28} /></div>
              <b>No dishes in this section</b>
              Try another category.
            </div>
          ) : (
            <div className="dish-grid">
              {visible.map(m => (
                <DishCard
                  key={m.id}
                  dish={m}
                  qty={cart[m.id] || 0}
                  onAdd={() => setQty(m.id, 1)}
                  onInc={() => setQty(m.id, (cart[m.id] || 0) + 1)}
                  onDec={() => setQty(m.id, (cart[m.id] || 0) - 1)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------------- CHECKOUT ---------------- */}
      {view === 'checkout' && (
        <section className="page">
          <button className="back-btn" onClick={() => setView('menu')}>
            <IconArrowLeft size={16} /> Back to menu
          </button>
          <h2 style={{ fontSize: 25, marginBottom: 14 }}>Checkout</h2>

          <div className="card">
            <h3><IconUser size={18} /> Order details</h3>
            {table ? (
              <p className="muted" style={{ margin: '0 0 12px', fontSize: 14 }}>
                Serving <b style={{ color: 'var(--text)' }}>Table {table}</b>{' '}
                <button className="back-btn" style={{ margin: 0, padding: '0 0 0 6px', display: 'inline' }} onClick={() => setSheet('table')}>Change</button>
              </p>
            ) : (
              <p style={{ margin: '0 0 12px', fontSize: 14, color: '#ff948b' }}>
                Please pick your table to continue.{' '}
                <button className="back-btn" style={{ margin: 0, padding: '0 0 0 4px', display: 'inline' }} onClick={() => setSheet('table')}>Select table</button>
              </p>
            )}
            <label className="field" style={{ marginBottom: 0 }}>
              <span>Your name (optional)</span>
              <input value={customerName} maxLength={40} placeholder="e.g. Priya" onChange={e => setCustomerName(e.target.value)} />
            </label>
          </div>

          <div className="card">
            <h3><IconCard size={18} /> Payment method</h3>
            <div className="pay-grid">
              {PAY_OPTIONS.map(o => (
                <button key={o.key} type="button" className={`pay-card ${payMethod === o.key ? 'selected' : ''}`} onClick={() => setPayMethod(o.key)} title={o.sub}>
                  <o.Icon size={22} />
                  {o.label}
                </button>
              ))}
            </div>
            <p className="demo-note">
              <IconInfo size={15} />
              Demo mode: online payments are simulated. No real money is charged.
            </p>
          </div>

          <div className="card">
            <h3><IconReceipt size={18} /> Your order</h3>
            {lines.map(l => (
              <div className="sum-row" key={l.id}>
                <span>{l.emoji} {l.name} × {l.qty}</span>
                <span>{money(l.price * l.qty)}</span>
              </div>
            ))}
            <div className="bill-box">
              <div className="sum-row"><span>Item total</span><span>{money(total)}</span></div>
              <div className="sum-row total"><span>Total</span><span>{money(total)}</span></div>
            </div>
          </div>

          <button className="btn btn-gold btn-block" disabled={placing || !table || lines.length === 0} onClick={placeOrder}>
            {placing
              ? (payMethod === 'cash' ? 'Placing order…' : 'Processing payment…')
              : payMethod === 'cash'
                ? `Place order · Pay ${money(total)} at counter`
                : `Pay ${money(total)} & place order`}
          </button>
        </section>
      )}

      {/* ---------------- TRACK ---------------- */}
      {view === 'track' && order && (
        <section className="page">
          <div className="card track-hero">
            <div className="track-icon">
              {order.status === 'cancelled' ? <IconX size={28} /> : order.status === 'served' ? <IconSpark size={28} /> : <IconReceipt size={28} />}
            </div>
            <h2>Order <span className="gold-text">#{order.number}</span></h2>
            <p>
              Table {order.table} · placed at {timeStr(order.createdAt, settings.timezone)}
              {order.customerName ? ` · ${order.customerName}` : ''}
            </p>
            <div className="track-badges">
              <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-green' : 'badge-gold'}`}>
                {order.paymentStatus === 'paid' ? 'Paid' : 'Payment pending'} · {PAY_LONG[order.paymentMethod]}
              </span>
              <span className="badge badge-grey"><IconClock size={12} /> Live status</span>
            </div>
          </div>

          <div className="card">
            <h3><IconClock size={18} /> Order status</h3>
            {order.status === 'cancelled' ? (
              <div className="empty-state" style={{ padding: '20px 10px' }}>
                <div className="big"><IconX size={28} /></div>
                <b>Order cancelled</b>
                Please speak to our staff or place a new order.
              </div>
            ) : (
              <div className="steps">
                {STEPS.map((s, i) => {
                  const idx = STEPS.findIndex(x => x.key === order.status);
                  const cls = i < idx ? 'done' : i === idx ? 'current' : 'pending';
                  return (
                    <div className={`step ${cls}`} key={s.key}>
                      <div className="step-dot">{i < idx ? <IconCheck size={14} /> : i + 1}</div>
                      <div className="step-line" />
                      <div>
                        <div className="step-title">{s.title}</div>
                        <div className="step-sub">{s.sub}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {order.paymentStatus === 'pending' && order.status !== 'cancelled' && (
              <p className="panel-note">Please pay {money(order.total)} in cash at the counter.</p>
            )}
          </div>

          <div className="card">
            <h3><IconReceipt size={18} /> Items</h3>
            {order.items.map((it, i) => (
              <div className="sum-row" key={i}>
                <span>{it.name} × {it.qty}</span>
                <span>{money(it.price * it.qty)}</span>
              </div>
            ))}
            <div className="bill-box">
              <div className="sum-row"><span>Item total</span><span>{money(order.subtotal)}</span></div>
              <div className="sum-row total"><span>Total</span><span>{money(order.total)}</span></div>
            </div>
          </div>

          <button className="btn btn-gold btn-block" onClick={orderMore}>Order more items</button>
        </section>
      )}

      {/* ---------------- CART BAR ---------------- */}
      {view === 'menu' && count > 0 && (
        <div className="cart-bar">
          <div className="inner">
            <div>
              <div className="count">{count} item{count === 1 ? '' : 's'} in cart</div>
              <div className="total">{money(total)}</div>
            </div>
            <button className="btn btn-gold" onClick={() => setSheet('cart')}>
              <IconBag size={17} /> View cart <IconArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ---------------- SHEETS ---------------- */}
      {sheet === 'cart' && count > 0 && (
        <Sheet title="Your cart" onClose={() => setSheet(null)}>
          {lines.map(l => (
            <div className="cart-line" key={l.id}>
              <div>
                <div className="l-name">{l.emoji} {l.name}</div>
                <div className="l-sub">{money(l.price)} each</div>
              </div>
              <div className="l-right">
                <div className="stepper">
                  <button onClick={() => setQty(l.id, l.qty - 1)} aria-label="Remove one"><IconMinus size={15} /></button>
                  <span className="qty">{l.qty}</span>
                  <button onClick={() => setQty(l.id, l.qty + 1)} aria-label="Add one"><IconPlus size={15} /></button>
                </div>
                <b className="l-price">{money(l.price * l.qty)}</b>
              </div>
            </div>
          ))}
          <div className="bill-box">
            <div className="sum-row"><span>Item total</span><span>{money(total)}</span></div>
            <div className="sum-row total"><span>To pay</span><span>{money(total)}</span></div>
          </div>
          <button className="btn btn-gold btn-block" onClick={() => { setSheet(null); setView('checkout'); window.scrollTo({ top: 0 }); }}>
            Checkout · {money(total)} <IconArrowRight size={16} />
          </button>
        </Sheet>
      )}

      {sheet === 'table' && (
        <Sheet title="Select your table" onClose={() => setSheet(null)}>
          <p className="muted" style={{ fontSize: 13.5, margin: '0 0 14px' }}>
            You can also scan the QR code placed on your table.
          </p>
          <div className="pill-row">
            {Array.from({ length: settings.tables }, (_, i) => i + 1).map(n => (
              <button key={n} className={`pill ${table === n ? 'active' : ''}`} onClick={() => pickTable(n)}>
                Table {n}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {toast && <div className="toast" key={toast.id}>{toast.msg}</div>}
    </div>
  );
}
