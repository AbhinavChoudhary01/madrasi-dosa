import { useEffect, useMemo, useState } from 'react';
import { money, PAY_LABELS } from '../format.js';
import { IconX, IconPlus, IconMinus, IconInfo, IconCheck } from '../icons.jsx';

export function Sheet({ title, onClose, children }) {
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

function QtyControl({ qty, onAdd, onInc, onDec }) {
  if (qty > 0) {
    return (
      <div className="stepper">
        <button type="button" onClick={onDec} aria-label="Remove one"><IconMinus size={15} /></button>
        <span className="qty">{qty}</span>
        <button type="button" onClick={onInc} aria-label="Add one"><IconPlus size={15} /></button>
      </div>
    );
  }
  return (
    <button type="button" className="add-btn" onClick={onAdd}><IconPlus size={14} /> Add</button>
  );
}

/* ---------------- New order (taken by the owner) ---------------- */

export function NewOrderSheet({ settings, call, onClose, onDone }) {
  const [menu, setMenu] = useState(null);
  const [cart, setCart] = useState({});
  const [table, setTable] = useState(1);
  const [pay, setPay] = useState('cash');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    call('/api/admin/menu')
      .then(list => { if (alive) setMenu(list.filter(x => x.available)); })
      .catch(e => { if (alive) { setErr(e.message); setMenu([]); } });
    return () => { alive = false; };
  }, [call]);

  const lines = useMemo(
    () => Object.entries(cart)
      .map(([id, qty]) => {
        const m = (menu || []).find(x => x.id === id);
        return m ? { ...m, qty } : null;
      })
      .filter(Boolean),
    [cart, menu],
  );
  const total = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;

  function setQty(id, qty) {
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(20, qty);
      return next;
    });
  }

  async function submit() {
    if (lines.length === 0) return;
    setBusy(true);
    setErr('');
    try {
      const order = await call('/api/admin/orders', {
        method: 'POST',
        body: {
          table,
          customerName: name.trim(),
          paymentMethod: pay,
          items: lines.map(l => ({ id: l.id, qty: l.qty })),
        },
      });
      onDone(order);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet title="New order" onClose={onClose}>
      <p className="muted" style={{ fontSize: 13, margin: '0 0 12px' }}>
        Use this when a customer cannot order by QR code. The order goes to the kitchen like any other order.
      </p>

      <div className="section-label" style={{ marginTop: 0 }}>Tap the table</div>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {Array.from({ length: settings.tables }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" className={`pill ${table === n ? 'active' : ''}`} onClick={() => setTable(n)}>
            Table {n}
          </button>
        ))}
      </div>

      <div className="section-label">Tap the payment method</div>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {[['cash', 'Cash at counter'], ['upi', 'UPI'], ['card', 'Card']].map(([k, label]) => (
          <button key={k} type="button" className={`pill ${pay === k ? 'active' : ''}`} onClick={() => setPay(k)}>
            {label}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Customer name (optional)</span>
        <input value={name} maxLength={40} placeholder="e.g. Ramesh" onChange={e => setName(e.target.value)} />
      </label>

      <div className="section-label">Tap Add for the dishes</div>
      {menu === null ? (
        <div className="empty-state" style={{ padding: '20px 10px' }}>Loading the menu…</div>
      ) : menu.length === 0 ? (
        <div className="empty-state" style={{ padding: '20px 10px' }}>No dishes are available right now.</div>
      ) : (
        <div className="picker-list">
          {menu.map(m => (
            <div className="cart-line" key={m.id}>
              <div>
                <div className="l-name">{m.emoji || '🍽️'} {m.name}</div>
                <div className="l-sub">{money(m.price)}</div>
              </div>
              <QtyControl
                qty={cart[m.id] || 0}
                onAdd={() => setQty(m.id, 1)}
                onInc={() => setQty(m.id, (cart[m.id] || 0) + 1)}
                onDec={() => setQty(m.id, (cart[m.id] || 0) - 1)}
              />
            </div>
          ))}
        </div>
      )}

      <div className="bill-box">
        <div className="sum-row">
          <span>Order for</span>
          <span><b style={{ color: 'var(--text)' }}>Table {table}</b> · {PAY_LABELS[pay]}</span>
        </div>
        <div className="sum-row total"><span>To pay</span><span>{money(total)}</span></div>
      </div>

      {err && <p style={{ color: '#ff948b', fontSize: 13, margin: '0 0 10px' }}>{err}</p>}

      <button className="btn btn-gold btn-block" disabled={lines.length === 0 || busy} onClick={submit}>
        {busy ? 'Placing order…' : `Place order${lines.length ? ' · ' + money(total) : ''}`}
      </button>
    </Sheet>
  );
}

/* ---------------- Edit table / payment of an order ---------------- */

export function EditOrderSheet({ order, settings, onClose, onSave }) {
  const [table, setTable] = useState(order.table);
  const [pay, setPay] = useState(order.paymentMethod);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const ok = await onSave(order.id, { table, paymentMethod: pay });
    if (!ok) setBusy(false);
  }

  return (
    <Sheet title={`Edit order #${order.number}`} onClose={onClose}>
      <div className="section-label" style={{ marginTop: 0 }}>Tap the table</div>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {Array.from({ length: settings.tables }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" className={`pill ${table === n ? 'active' : ''}`} onClick={() => setTable(n)}>
            Table {n}
          </button>
        ))}
      </div>

      <div className="section-label">Tap the payment method</div>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        {[['cash', 'Cash at counter'], ['upi', 'UPI'], ['card', 'Card']].map(([k, label]) => (
          <button key={k} type="button" className={`pill ${pay === k ? 'active' : ''}`} onClick={() => setPay(k)}>
            {label}
          </button>
        ))}
      </div>

      <p className="panel-note" style={{ margin: '0 0 14px' }}>
        The payment status (paid or pending) stays the same. Use “Mark paid” on the order to change it.
      </p>

      <button className="btn btn-gold btn-block" disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </Sheet>
  );
}

/* ---------------- Add more dishes to an existing order ---------------- */

export function AddItemsSheet({ order, call, onClose, onDone }) {
  const [menu, setMenu] = useState(null);
  const [cart, setCart] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    call('/api/admin/menu')
      .then(list => { if (alive) setMenu(list.filter(x => x.available)); })
      .catch(e => { if (alive) { setErr(e.message); setMenu([]); } });
    return () => { alive = false; };
  }, [call]);

  const lines = useMemo(
    () => Object.entries(cart)
      .map(([id, qty]) => {
        const m = (menu || []).find(x => x.id === id);
        return m ? { ...m, qty } : null;
      })
      .filter(Boolean),
    [cart, menu],
  );
  const added = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;
  const newTotal = Math.round((order.total + added) * 100) / 100;

  function setQty(id, qty) {
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(20, qty);
      return next;
    });
  }

  async function submit() {
    if (lines.length === 0) return;
    setBusy(true);
    setErr('');
    try {
      const updated = await call(`/api/admin/orders/${order.id}/add-items`, {
        method: 'POST',
        body: { items: lines.map(l => ({ id: l.id, qty: l.qty })) },
      });
      onDone(updated);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet title={`Add items to order #${order.number}`} onClose={onClose}>
      <p className="muted" style={{ fontSize: 13, margin: '0 0 10px' }}>
        Table <b style={{ color: 'var(--text)' }}>{order.table}</b> · Current bill{' '}
        <b style={{ color: 'var(--gold)' }}>{money(order.total)}</b> · {order.paymentStatus === 'paid' ? 'Paid' : 'Payment pending'} ·{' '}
        {PAY_LABELS[order.paymentMethod]}
      </p>

      {order.paymentStatus === 'paid' && (
        <div className="note-box warn">
          <IconInfo size={15} />
          <span>This order is already paid. After you add items, it will show as payment pending. Collect the extra amount and tap <b>Mark paid</b>.</span>
        </div>
      )}
      {['ready', 'served'].includes(order.status) && (
        <div className="note-box ok">
          <IconCheck size={15} />
          <span>This order is already {order.status === 'served' ? 'served' : 'ready'}. The new dishes go back to the kitchen as a new order.</span>
        </div>
      )}

      <div className="section-label">Tap Add for the extra dishes</div>
      {menu === null ? (
        <div className="empty-state" style={{ padding: '20px 10px' }}>Loading the menu…</div>
      ) : menu.length === 0 ? (
        <div className="empty-state" style={{ padding: '20px 10px' }}>No dishes are available right now.</div>
      ) : (
        <div className="picker-list">
          {menu.map(m => {
            const already = order.items.find(i => i.name === m.name);
            return (
              <div className="cart-line" key={m.id}>
                <div>
                  <div className="l-name">{m.emoji || '🍽️'} {m.name}</div>
                  <div className="l-sub">
                    {money(m.price)}{already ? ` · already in order: ${already.qty}` : ''}
                  </div>
                </div>
                <QtyControl
                  qty={cart[m.id] || 0}
                  onAdd={() => setQty(m.id, 1)}
                  onInc={() => setQty(m.id, (cart[m.id] || 0) + 1)}
                  onDec={() => setQty(m.id, (cart[m.id] || 0) - 1)}
                />
              </div>
            );
          })}
        </div>
      )}

      <div className="bill-box">
        <div className="sum-row"><span>Extra items</span><span>{money(added)}</span></div>
        <div className="sum-row"><span>Old bill</span><span>{money(order.total)}</span></div>
        <div className="sum-row total"><span>New bill total</span><span>{money(newTotal)}</span></div>
      </div>

      {err && <p style={{ color: '#ff948b', fontSize: 13, margin: '0 0 10px' }}>{err}</p>}

      <button className="btn btn-gold btn-block" disabled={lines.length === 0 || busy} onClick={submit}>
        {busy ? 'Adding…' : `Add to order #${order.number}${lines.length ? ` · +${money(added)}` : ''}`}
      </button>
    </Sheet>
  );
}
