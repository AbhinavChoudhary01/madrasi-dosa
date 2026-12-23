const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const QRCode = require('qrcode');

// Load optional settings from the .env file next to this file.
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch {}

// Use the restaurant's time zone for order times, "today" and daily reports (default: India).
const TIMEZONE = process.env.TIMEZONE || 'Asia/Kolkata';
process.env.TZ = TIMEZONE;

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(__dirname, process.env.DATA_DIR) : path.join(__dirname, 'data', 'db');
let mongoServer = null;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

const { Schema, model } = mongoose;

/* ----------------------------- Models ----------------------------- */

const MenuItem = model('MenuItem', new Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  category: { type: String, default: 'Tiffins' },
  emoji: { type: String, default: '🍽️' },
  available: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
}));

const Order = model('Order', new Schema({
  number: { type: Number, index: true },
  table: { type: Number, required: true },
  customerName: { type: String, default: '' },
  items: [{
    menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String,
    price: Number,
    qty: Number,
  }],
  subtotal: Number,
  tax: Number,
  total: Number,
  paymentMethod: { type: String, enum: ['upi', 'card', 'cash'], required: true },
  paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  source: { type: String, enum: ['qr', 'counter'], default: 'qr' },
  status: { type: String, enum: ['placed', 'preparing', 'ready', 'served', 'cancelled'], default: 'placed' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}));

const Settings = model('Settings', new Schema({
  key: { type: String, unique: true, default: 'restaurant' },
  name: String,
  tagline: String,
  address: String,
  phone: String,
  tables: Number,
}));

// Logged-out owner logins. Stored in the database so a login stays closed after a
// restart, even on a host without a permanent disk.
const EndedSession = model('EndedSession', new Schema({
  tokenHash: { type: String, unique: true, index: true },
  endedAt: { type: Date, default: Date.now },
}));

/* ----------------------------- Seed data ----------------------------- */

const SEED_MENU = [
  { name: 'Masala Dosa', description: 'Crisp dosa filled with spiced potato masala, served with sambar and chutney.', price: 90, category: 'Dosa', emoji: '🥞' },
  { name: 'Plain Dosa', description: 'Thin golden rice crepe, crisp at the edges. Served with chutney and sambar.', price: 70, category: 'Dosa', emoji: '🥞' },
  { name: 'Mysore Masala Dosa', description: 'Dosa smeared with fiery Mysore chutney and filled with potato masala.', price: 110, category: 'Dosa', emoji: '🌶️' },
  { name: 'Rava Dosa', description: 'Lacy semolina dosa with onion and green chilli. Extra crisp.', price: 100, category: 'Dosa', emoji: '🥞' },
  { name: 'Uttapam', description: 'Thick soft pancake topped with onion, tomato and coriander.', price: 85, category: 'Tiffins', emoji: '🥘' },
  { name: 'Idli Sambhar', description: 'Two fluffy steamed idlis with hot sambhar and coconut chutney.', price: 60, category: 'Tiffins', emoji: '🍥' },
  { name: 'Medu Vada', description: 'Two crisp urad dal fritters with sambhar and chutney.', price: 65, category: 'Tiffins', emoji: '🍩' },
  { name: 'South Indian Thali', description: 'Rice, sambhar, rasam, two curries, poriyal, papad, curd and sweet.', price: 220, category: 'Meals', emoji: '🍛' },
  { name: 'Filter Coffee', description: 'Traditional degree coffee with frothy milk.', price: 40, category: 'Beverages', emoji: '☕' },
];

async function seed() {
  if ((await MenuItem.countDocuments()) === 0) {
    await MenuItem.insertMany(SEED_MENU);
  }
  if (!(await Settings.findOne({ key: 'restaurant' }))) {
    await Settings.create({
      key: 'restaurant',
      name: 'Madrasi Dosa',
      tagline: 'Crisp dosas, filter coffee and more — order from your table.',
      address: '12 Anna Salai, Chennai',
      phone: '+91 98765 43210',
      tables: 8,
    });
  } else {
    // One-time rename for restaurants that still have the old default name.
    await Settings.updateOne({ key: 'restaurant', name: 'Madras Tiffin House' }, { $set: { name: 'Madrasi Dosa' } });
  }
}

/* ----------------------------- App ----------------------------- */

const app = express();

// The pages can live on another address (for example Vercel) and call this server
// (for example on Render). The login travels in a header, not in a cookie, so a
// wildcard is safe. Set CORS_ORIGIN to limit it to your own web address.
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '100kb' }));

// The React app is built into dist/ by "npm run build".
const DIST_DIR = path.join(__dirname, 'dist');
app.use(express.static(DIST_DIR));
// Customer menu at /, owner dashboard at /admin.
app.get(['/', '/admin', '/admin.html'], (req, res) => {
  const file = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(file)) {
    return res.status(503).send('The Madrasi Dosa app is not built yet. Run "npm run build" first, then start the app again.');
  }
  res.sendFile(file);
});

function publicSettings(s) {
  return { name: s.name, tagline: s.tagline, address: s.address, phone: s.phone, tables: s.tables, timezone: TIMEZONE };
}

function orderView(o) {
  return {
    id: o._id,
    number: o.number,
    table: o.table,
    customerName: o.customerName,
    items: o.items.map(i => ({ name: i.name, price: i.price, qty: i.qty })),
    subtotal: o.subtotal,
    tax: o.tax,
    total: o.total,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    source: o.source || 'qr',
    status: o.status,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

/* ----------------------------- Auth helpers ----------------------------- */

// Owner logins are signed with a secret key from ADMIN_SECRET, or from a key file
// in the data folder (data/session-secret). They do not expire by time and they are
// not stored in the database, so a database reset or restore never logs the owner out.
// A login ends only when the owner logs out; the ended logins are kept in the database
// and in memory, so a logged-out login stays closed after restarts too.
const STATE_DIR = path.dirname(DATA_DIR);
const SECRET_FILE = path.join(STATE_DIR, 'session-secret');

function sessionSecret() {
  if (process.env.ADMIN_SECRET) return process.env.ADMIN_SECRET;
  try {
    const saved = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch { /* first start: make a new key below */ }
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const fresh = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, fresh, { mode: 0o600 });
  return fresh;
}
const SESSION_SECRET = sessionSecret();

const endedTokens = new Set();

function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signSessionToken() {
  const payload = crypto.randomBytes(24).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifySessionToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  return !endedTokens.has(tokenHash(token));
}

async function endSessionToken(token) {
  const h = tokenHash(token);
  endedTokens.add(h);
  try {
    await EndedSession.updateOne({ tokenHash: h }, { $setOnInsert: { tokenHash: h } }, { upsert: true });
  } catch (err) {
    console.error('Could not save ended login:', err);
  }
}

function requireAdmin(req, res, next) {
  const token = req.get('x-admin-token') || '';
  if (!token || !verifySessionToken(token)) {
    return res.status(401).json({ error: 'Login required. Please log in again.' });
  }
  req.adminToken = token;
  next();
}

/* ----------------------------- Public API ----------------------------- */

app.get('/api/settings', async (req, res) => {
  const s = await Settings.findOne({ key: 'restaurant' });
  res.json(publicSettings(s));
});

app.get('/api/menu', async (req, res) => {
  const items = await MenuItem.find().sort({ category: 1, createdAt: 1 }).lean();
  res.json(items.map(i => ({
    id: i._id, name: i.name, description: i.description, price: i.price,
    category: i.category, emoji: i.emoji, available: i.available,
  })));
});

// Create an order. "qr" orders come from customers, "counter" orders are taken by the owner.
function placeOrder(source) {
  return async (req, res) => {
  try {
    const { table, items, paymentMethod, customerName } = req.body || {};
    const tableNo = Number(table);
    const settings = await Settings.findOne({ key: 'restaurant' });
    if (!Number.isInteger(tableNo) || tableNo < 1 || tableNo > settings.tables) {
      return res.status(400).json({ error: 'Pick a valid table number.' });
    }
    if (!['upi', 'card', 'cash'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Pick a payment method.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const lines = [];
    for (const raw of items) {
      const qty = Number(raw.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({ error: 'Item quantity must be between 1 and 20.' });
      }
      const menuItem = await MenuItem.findById(raw.id).lean().catch(() => null);
      if (!menuItem) return res.status(400).json({ error: 'One of the items is no longer on the menu.' });
      if (!menuItem.available) return res.status(400).json({ error: `${menuItem.name} is sold out right now.` });
      lines.push({ menuItem: menuItem._id, name: menuItem.name, price: menuItem.price, qty });
    }

    // No GST: the customer pays only the menu price.
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const tax = 0;
    const total = Math.round(subtotal * 100) / 100;

    const last = await Order.findOne().sort({ number: -1 }).lean();
    const number = (last?.number || 100) + 1;

    const order = await Order.create({
      number,
      table: tableNo,
      customerName: String(customerName || '').trim().slice(0, 40),
      items: lines,
      subtotal,
      tax,
      total,
      paymentMethod,
      paymentStatus: paymentMethod === 'cash' ? 'pending' : 'paid',
      source,
      status: 'placed',
    });

    res.status(201).json(orderView(order));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not place the order. Try again.' });
  }
  };
}

app.post('/api/orders', placeOrder('qr'));
app.post('/api/admin/orders', requireAdmin, placeOrder('counter'));

app.get('/api/orders/:id', async (req, res) => {
  const order = await Order.findById(req.params.id).lean().catch(() => null);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json(orderView(order));
});

/* ----------------------------- Admin API ----------------------------- */

app.post('/api/admin/login', async (req, res) => {
  const password = String(req.body?.password || '');
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Wrong password.' });
  }
  // The login has no end time. It stays valid until the owner logs out.
  res.json({ token: signSessionToken() });
});

// The owner closes shop: this ends the login for good.
app.post('/api/admin/logout', requireAdmin, async (req, res) => {
  await endSessionToken(req.adminToken);
  res.json({ ok: true });
});

app.get('/api/admin/orders', requireAdmin, async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(300).lean();
  res.json(orders.map(orderView));
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const { status, paymentStatus, table, paymentMethod } = req.body || {};
  const update = { updatedAt: new Date() };
  if (status !== undefined) {
    if (!['placed', 'preparing', 'ready', 'served', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Unknown order status.' });
    }
    update.status = status;
  }
  if (paymentStatus !== undefined) {
    if (!['pending', 'paid'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Unknown payment status.' });
    }
    update.paymentStatus = paymentStatus;
  }
  if (table !== undefined) {
    const t = Number(table);
    const settings = await Settings.findOne({ key: 'restaurant' }).lean();
    if (!Number.isInteger(t) || t < 1 || t > (settings?.tables || 8)) {
      return res.status(400).json({ error: 'Pick a valid table number.' });
    }
    update.table = t;
  }
  if (paymentMethod !== undefined) {
    if (!['upi', 'card', 'cash'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Unknown payment method.' });
    }
    update.paymentMethod = paymentMethod;
  }
  const order = await Order.findByIdAndUpdate(req.params.id, update, { new: true }).lean().catch(() => null);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.json(orderView(order));
});

// Add more dishes to an order that already exists. The new dishes go on the same bill.
app.post('/api/admin/orders/:id/add-items', requireAdmin, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).catch(() => null);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'This order is cancelled. Please take a new order instead.' });
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) return res.status(400).json({ error: 'Pick at least one item to add.' });

    for (const raw of items) {
      const qty = Number(raw.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({ error: 'Item quantity must be between 1 and 20.' });
      }
      const menuItem = await MenuItem.findById(raw.id).lean().catch(() => null);
      if (!menuItem) return res.status(400).json({ error: 'One of the items is no longer on the menu.' });
      if (!menuItem.available) return res.status(400).json({ error: `${menuItem.name} is sold out right now.` });
      const existing = order.items.find(i => String(i.menuItem) === String(menuItem._id) && i.price === menuItem.price);
      if (existing) {
        existing.qty = Math.min(99, existing.qty + qty);
      } else {
        order.items.push({ menuItem: menuItem._id, name: menuItem.name, price: menuItem.price, qty });
      }
    }

    order.subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
    order.tax = 0;
    order.total = Math.round(order.subtotal * 100) / 100;
    // New food has to be cooked, also when the order was already ready or served.
    if (order.status === 'served' || order.status === 'ready') order.status = 'placed';
    // If the bill was already paid, the extra amount has to be collected.
    if (order.paymentStatus === 'paid') order.paymentStatus = 'pending';
    order.updatedAt = new Date();
    await order.save();

    res.json(orderView(order.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not add the items. Try again.' });
  }
});

app.get('/api/admin/menu', requireAdmin, async (req, res) => {
  const items = await MenuItem.find().sort({ category: 1, createdAt: 1 }).lean();
  res.json(items.map(i => ({
    id: i._id, name: i.name, description: i.description, price: i.price,
    category: i.category, emoji: i.emoji, available: i.available,
  })));
});

function cleanItem(body) {
  const out = {};
  if (body.name !== undefined) out.name = String(body.name).trim().slice(0, 60);
  if (body.description !== undefined) out.description = String(body.description).trim().slice(0, 200);
  if (body.price !== undefined) out.price = Number(body.price);
  if (body.category !== undefined) out.category = String(body.category).trim().slice(0, 30) || 'Tiffins';
  if (body.emoji !== undefined) out.emoji = String(body.emoji).trim().slice(0, 8) || '🍽️';
  if (body.available !== undefined) out.available = Boolean(body.available);
  return out;
}

app.post('/api/admin/menu', requireAdmin, async (req, res) => {
  const data = cleanItem({ category: 'Tiffins', emoji: '🍽️', available: true, ...req.body });
  if (!data.name) return res.status(400).json({ error: 'Item name is required.' });
  if (!Number.isFinite(data.price) || data.price < 0) return res.status(400).json({ error: 'Enter a valid price.' });
  const item = await MenuItem.create(data);
  res.status(201).json({
    id: item._id, name: item.name, description: item.description, price: item.price,
    category: item.category, emoji: item.emoji, available: item.available,
  });
});

app.patch('/api/admin/menu/:id', requireAdmin, async (req, res) => {
  const data = cleanItem(req.body || {});
  if (data.name !== undefined && !data.name) return res.status(400).json({ error: 'Item name is required.' });
  if (data.price !== undefined && (!Number.isFinite(data.price) || data.price < 0)) {
    return res.status(400).json({ error: 'Enter a valid price.' });
  }
  const item = await MenuItem.findByIdAndUpdate(req.params.id, data, { new: true }).lean().catch(() => null);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  res.json({
    id: item._id, name: item.name, description: item.description, price: item.price,
    category: item.category, emoji: item.emoji, available: item.available,
  });
});

app.delete('/api/admin/menu/:id', requireAdmin, async (req, res) => {
  const item = await MenuItem.findByIdAndDelete(req.params.id).lean().catch(() => null);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  res.json({ ok: true });
});

app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = await Order.find({ createdAt: { $gte: start } }).lean();
  const active = today.filter(o => o.status !== 'cancelled');
  const paidRevenue = active.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0);
  const pendingAmount = active.filter(o => o.paymentStatus === 'pending').reduce((s, o) => s + o.total, 0);
  const live = await Order.countDocuments({ status: { $in: ['placed', 'preparing', 'ready'] } });

  const itemMap = {};
  for (const o of active) {
    for (const it of o.items) {
      itemMap[it.name] = itemMap[it.name] || { name: it.name, qty: 0, revenue: 0 };
      itemMap[it.name].qty += it.qty;
      itemMap[it.name].revenue += it.qty * it.price;
    }
  }
  const topItems = Object.values(itemMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

  res.json({
    ordersToday: active.length,
    cancelledToday: today.length - active.length,
    paidRevenue,
    pendingAmount,
    live,
    topItems,
  });
});

// Daily sales report: one entry per day, newest first.
app.get('/api/admin/reports/daily', requireAdmin, async (req, res) => {
  const wanted = parseInt(req.query.days, 10);
  const days = Number.isInteger(wanted) ? Math.min(90, Math.max(1, wanted)) : 14;
  const tz = TIMEZONE;

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: start }, status: { $ne: 'cancelled' } } },
    { $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } },
      orders: { $sum: 1 },
      totalSales: { $sum: '$total' },
      cashCollected: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentMethod', 'cash'] }, { $eq: ['$paymentStatus', 'paid'] }] }, '$total', 0] } },
      onlineCollected: { $sum: { $cond: [{ $and: [{ $ne: ['$paymentMethod', 'cash'] }, { $eq: ['$paymentStatus', 'paid'] }] }, '$total', 0] } },
      pendingAmount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$total', 0] } },
      items: { $push: '$items' },
    } },
  ]);

  const byDay = new Map();
  for (const r of rows) {
    const dishMap = new Map();
    for (const list of r.items || []) {
      for (const it of list) {
        const d = dishMap.get(it.name) || { name: it.name, qty: 0, revenue: 0 };
        d.qty += it.qty;
        d.revenue += it.qty * it.price;
        dishMap.set(it.name, d);
      }
    }
    const topDishes = [...dishMap.values()]
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5)
      .map(d => ({ name: d.name, qty: d.qty, revenue: Math.round(d.revenue * 100) / 100 }));
    byDay.set(r._id, {
      orders: r.orders,
      totalSales: Math.round(r.totalSales * 100) / 100,
      cashCollected: Math.round(r.cashCollected * 100) / 100,
      onlineCollected: Math.round(r.onlineCollected * 100) / 100,
      pendingAmount: Math.round(r.pendingAmount * 100) / 100,
      topDishes,
    });
  }

  const pad = n => String(n).padStart(2, '0');
  const report = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const day = byDay.get(key) || { orders: 0, totalSales: 0, cashCollected: 0, onlineCollected: 0, pendingAmount: 0, topDishes: [] };
    report.push({ date: key, ...day });
  }

  res.json({ days, timezone: tz, report });
});

app.get('/api/admin/settings', requireAdmin, async (req, res) => {
  const s = await Settings.findOne({ key: 'restaurant' }).lean();
  res.json(publicSettings(s));
});

app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const update = {};
  if (b.name !== undefined) update.name = String(b.name).trim().slice(0, 60) || 'My Restaurant';
  if (b.tagline !== undefined) update.tagline = String(b.tagline).trim().slice(0, 140);
  if (b.address !== undefined) update.address = String(b.address).trim().slice(0, 160);
  if (b.phone !== undefined) update.phone = String(b.phone).trim().slice(0, 30);
  if (b.tables !== undefined) {
    const t = Number(b.tables);
    if (!Number.isInteger(t) || t < 1 || t > 100) return res.status(400).json({ error: 'Tables must be 1 to 100.' });
    update.tables = t;
  }
  const s = await Settings.findOneAndUpdate({ key: 'restaurant' }, update, { new: true }).lean();
  res.json(publicSettings(s));
});

// Public web address of the app, used inside QR codes.
// Order: PUBLIC_URL setting, then the address the owner's browser is using, then the request host.
function publicBaseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const fromBrowser = req.get('origin') || req.get('referer');
  if (fromBrowser) {
    try { return new URL(fromBrowser).origin; } catch { /* ignore a bad header */ }
  }
  return `${req.protocol}://${req.get('host')}`;
}

app.get('/api/admin/qrcodes', requireAdmin, async (req, res) => {
  const s = await Settings.findOne({ key: 'restaurant' }).lean();
  const base = publicBaseUrl(req);
  // A preview, local or private-network address opens only on this computer, not on a customer's phone.
  let hostname = '';
  try { hostname = new URL(base).hostname.toLowerCase(); } catch { /* keep it empty */ }
  const isLocal = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1\])/.test(hostname)
    || /\.(freebuff\.site|agent37\.app|local)$/.test(hostname);
  const needsPublicUrl = !process.env.PUBLIC_URL && isLocal;
  const qrs = [];
  for (let t = 1; t <= s.tables; t++) {
    const url = `${base}/?table=${t}`;
    qrs.push({ table: t, url, dataUrl: await QRCode.toDataURL(url, { width: 360, margin: 1 }) });
  }
  res.json({ base, needsPublicUrl, qrs });
});

/* ----------------------------- Start ----------------------------- */

async function start() {
  let uri = process.env.MONGODB_URI;
  if (uri) {
    // Use the MongoDB database given in MONGODB_URI, for example MongoDB Atlas.
    await mongoose.connect(uri);
    console.log('Connected to MongoDB using MONGODB_URI. Data is saved in that database.');
  } else {
    // Run a local MongoDB that keeps its files in DATA_DIR (default: data/db).
    // The files stay on disk, so orders, menu and settings survive restarts.
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create({
      instance: { dbName: 'dineflow', dbPath: DATA_DIR },
    });
    uri = mongoServer.getUri('dineflow');
    await mongoose.connect(uri);
    console.log(`MONGODB_URI is not set. Using the local MongoDB. Data folder: ${DATA_DIR}`);
  }
  for (const row of await EndedSession.find().lean()) endedTokens.add(row.tokenHash);
  await seed();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madrasi Dosa is running at http://localhost:${PORT}`);
    console.log(`Owner dashboard: http://localhost:${PORT}/admin`);
  });
}

// Stop the database cleanly when the app is stopped, so no data is lost.
async function shutdown(signal) {
  console.log(`\n${signal} received. Closing Madrasi Dosa…`);
  try { await mongoose.disconnect(); } catch {}
  if (mongoServer) {
    try { await mongoServer.stop(); } catch {}
  }
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch(err => {
  console.error('Failed to start Madrasi Dosa:', err);
  process.exit(1);
});
