// Process Atlas server: static site, accounts, quotes, owner dashboard API.
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CATALOGUE, DEFAULT_PRICING, evaluate } from './shared/calc.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 3000);
const SECURE = process.env.NODE_ENV === 'production';
if (!existsSync(DATA)) mkdirSync(DATA, { recursive: true });

// ------------------------------------------------------------------ database
const db = new DatabaseSync(path.join(DATA, 'atlas.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  company TEXT DEFAULT '', phone TEXT DEFAULT '', country TEXT DEFAULT '',
  pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY, ref TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  equipment TEXT NOT NULL, spec TEXT NOT NULL, results TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1, estimate REAL NOT NULL,
  offer REAL, status TEXT NOT NULL DEFAULT 'new',
  customer_note TEXT DEFAULT '', owner_note TEXT DEFAULT '',
  site TEXT DEFAULT '', needed_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

const STATUSES = ['new', 'review', 'offered', 'won', 'lost'];

function getPricing() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('pricing');
  if (!row) return structuredClone(DEFAULT_PRICING);
  const saved = JSON.parse(row.value);
  return { ...DEFAULT_PRICING, ...saved, rates: { ...DEFAULT_PRICING.rates, ...saved.rates } };
}

// ------------------------------------------------------------------ auth helpers
const hashPass = (pw) => {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 64).toString('hex')}`;
};
const checkPass = (pw, stored) => {
  const [salt, hash] = stored.split(':');
  const test = scryptSync(pw, Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(test, Buffer.from(hash, 'hex'));
};
const sha = (s) => createHash('sha256').update(s).digest('hex');
const SESSION_DAYS = 14;

function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(sha(token), userId, Date.now() + SESSION_DAYS * 864e5);
  res.cookie('atlas_sid', token, { httpOnly: true, sameSite: 'lax', secure: SECURE, maxAge: SESSION_DAYS * 864e5, path: '/' });
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

// Owner account on first run, three ways:
//  1. ADMIN_EMAIL + ADMIN_PASSWORD in the environment seed it (production);
//  2. OWNER_SETUP=1 leaves it unclaimed until the owner creates it at /admin
//     (private environments such as a Codespace, where only the owner can reach the site);
//  3. otherwise a one-time random password is printed to the console.
const hasOwner = () => !!db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
const OWNER_SETUP = process.env.OWNER_SETUP === '1';
if (!hasOwner() && (process.env.ADMIN_PASSWORD || !OWNER_SETUP)) {
  const email = (process.env.ADMIN_EMAIL || 'owner@process-atlas.local').toLowerCase();
  const pw = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
  db.prepare("INSERT INTO users (email, name, company, pass, role) VALUES (?, ?, ?, ?, 'admin')")
    .run(email, 'المالك', 'Process Atlas', hashPass(pw));
  console.log(`\n  Owner account created\n  email:    ${email}\n  password: ${process.env.ADMIN_PASSWORD ? '(from ADMIN_PASSWORD)' : pw}\n  Change it after the first sign-in.\n`);
} else if (!hasOwner()) {
  console.log('\n  No owner account yet: open /admin in the browser to create it.\n');
}

// ------------------------------------------------------------------ app
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// The pages carry one inline import map; allow exactly that script by hash.
const scriptHashes = new Set();
for (const f of readdirSync(path.join(ROOT, 'public')).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(path.join(ROOT, 'public', f), 'utf8');
  for (const m of html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g))
    scriptHashes.add(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
}
const CSP = `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' ${[...scriptHashes].join(' ')}; connect-src 'self'; font-src 'self'; frame-ancestors 'self'`;

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': CSP
  });
  next();
});

// Every state-changing API call must be JSON: a cross-site form post cannot
// set that content type without a CORS preflight, which we never grant.
app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) && !req.is('application/json')) return res.status(415).json({ error: 'json_required' });
  next();
});

app.use((req, res, next) => {
  const token = readCookie(req, 'atlas_sid');
  if (token) {
    const row = db.prepare(`SELECT u.id, u.email, u.name, u.company, u.phone, u.country, u.role, s.expires_at
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).get(sha(token));
    if (row && row.expires_at > Date.now()) { delete row.expires_at; req.user = row; }
  }
  next();
});
const needUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'sign_in_required' }));
const needAdmin = (req, res, next) => (req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'owner_only' }));

// Simple in-memory throttle on sign-in attempts per IP + email.
const attempts = new Map();
function throttled(key) {
  const now = Date.now(), list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60e3);
  attempts.set(key, list);
  return list.length >= 8;
}

const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ---- auth
app.post('/api/auth/register', (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const name = clean(req.body.name, 120), pw = String(req.body.password || '');
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'invalid_email' });
  if (name.length < 2) return res.status(400).json({ error: 'name_required' });
  if (pw.length < 8) return res.status(400).json({ error: 'weak_password' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'email_taken' });
  const r = db.prepare('INSERT INTO users (email, name, company, phone, country, pass) VALUES (?, ?, ?, ?, ?, ?)')
    .run(email, name, clean(req.body.company, 160), clean(req.body.phone, 40), clean(req.body.country, 80), hashPass(pw));
  startSession(res, r.lastInsertRowid);
  res.json({ ok: true });
});

app.post('/api/auth/login', (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const key = `${req.ip}|${email}`;
  if (throttled(key)) return res.status(429).json({ error: 'too_many_attempts' });
  const u = db.prepare('SELECT id, pass FROM users WHERE email = ?').get(email);
  if (!u || !checkPass(String(req.body.password || ''), u.pass)) {
    attempts.get(key).push(Date.now());
    return res.status(401).json({ error: 'wrong_credentials' });
  }
  attempts.delete(key);
  startSession(res, u.id);
  res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  const token = readCookie(req, 'atlas_sid');
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
  res.clearCookie('atlas_sid', { path: '/' });
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => res.json({ user: req.user || null }));

// First-run owner setup (only with OWNER_SETUP=1, and only while no owner exists).
app.get('/api/setup', (req, res) => res.json({ needed: OWNER_SETUP && !hasOwner() }));
app.post('/api/setup', (req, res) => {
  if (!OWNER_SETUP || hasOwner()) return res.status(409).json({ error: 'owner_exists' });
  const email = clean(req.body.email, 160).toLowerCase();
  const name = clean(req.body.name, 120), pw = String(req.body.password || '');
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'invalid_email' });
  if (name.length < 2) return res.status(400).json({ error: 'name_required' });
  // If the owner already signed up as a customer with this email, promote that
  // account once they prove the password; otherwise create a new one.
  const existing = db.prepare('SELECT id, pass FROM users WHERE email = ?').get(email);
  if (existing) {
    if (!checkPass(pw, existing.pass)) return res.status(401).json({ error: 'setup_wrong_password' });
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
    startSession(res, existing.id);
    return res.json({ ok: true, promoted: true });
  }
  if (pw.length < 10) return res.status(400).json({ error: 'weak_owner_password' });
  const r = db.prepare("INSERT INTO users (email, name, company, pass, role) VALUES (?, ?, 'Process Atlas', ?, 'admin')").run(email, name, hashPass(pw));
  startSession(res, r.lastInsertRowid);
  res.json({ ok: true });
});

app.patch('/api/me', needUser, (req, res) => {
  const b = req.body;
  if (b.newPassword) {
    const u = db.prepare('SELECT pass FROM users WHERE id = ?').get(req.user.id);
    if (!checkPass(String(b.currentPassword || ''), u.pass)) return res.status(401).json({ error: 'wrong_credentials' });
    if (String(b.newPassword).length < 8) return res.status(400).json({ error: 'weak_password' });
    db.prepare('UPDATE users SET pass = ? WHERE id = ?').run(hashPass(String(b.newPassword)), req.user.id);
  }
  db.prepare('UPDATE users SET name = ?, company = ?, phone = ?, country = ? WHERE id = ?')
    .run(clean(b.name ?? req.user.name, 120) || req.user.name, clean(b.company ?? req.user.company, 160), clean(b.phone ?? req.user.phone, 40), clean(b.country ?? req.user.country, 80), req.user.id);
  res.json({ ok: true });
});

// ---- pricing (public read so the configurator shows the owner's live rates)
app.get('/api/pricing', (req, res) => res.json(getPricing()));

// ---- quotes
const quoteOut = (q) => ({ ...q, spec: JSON.parse(q.spec), results: JSON.parse(q.results) });

app.post('/api/quotes', needUser, (req, res) => {
  const type = String(req.body.equipment || '');
  if (!CATALOGUE[type]) return res.status(400).json({ error: 'unknown_equipment' });
  const qty = Math.max(1, Math.min(50, Math.floor(Number(req.body.quantity) || 1)));
  const r = evaluate(type, req.body.spec || {}, getPricing());          // server recomputes, ignoring any client price
  const ref = `PA-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  db.prepare(`INSERT INTO quotes (ref, user_id, equipment, spec, results, quantity, estimate, customer_note, site, needed_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(ref, req.user.id, type, JSON.stringify(r.spec), JSON.stringify({ rows: r.rows, warnings: r.warnings, lead: r.lead, mass: r.mass }),
      qty, r.cost * qty, clean(req.body.note, 2000), clean(req.body.site, 160), clean(req.body.neededBy, 20));
  res.json({ ok: true, ref, estimate: r.cost * qty });
});

app.get('/api/quotes', needUser, (req, res) => {
  const rows = db.prepare('SELECT * FROM quotes WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(quoteOut));                                         // owner_note is the owner's message to the customer
});

app.post('/api/quotes/:ref/respond', needUser, (req, res) => {
  const q = db.prepare('SELECT * FROM quotes WHERE ref = ? AND user_id = ?').get(req.params.ref, req.user.id);
  if (!q) return res.status(404).json({ error: 'not_found' });
  if (q.status !== 'offered') return res.status(409).json({ error: 'no_offer_yet' });
  const status = req.body.accept ? 'won' : 'lost';
  db.prepare("UPDATE quotes SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, q.id);
  res.json({ ok: true, status });
});

// ---- owner
app.get('/api/admin/summary', needAdmin, (req, res) => {
  const quotes = db.prepare(`SELECT q.id, q.ref, q.equipment, q.quantity, q.estimate, q.offer, q.status, q.created_at, q.updated_at,
      q.spec, q.results, q.customer_note, q.owner_note, q.site, q.needed_by,
      u.name AS customer, u.email, u.company, u.phone, u.country
    FROM quotes q JOIN users u ON u.id = q.user_id ORDER BY q.id DESC`).all().map(quoteOut);
  const customers = db.prepare(`SELECT u.id, u.name, u.email, u.company, u.phone, u.country, u.created_at,
      COUNT(q.id) AS quotes, COALESCE(SUM(CASE WHEN q.status = 'won' THEN COALESCE(q.offer, q.estimate) END), 0) AS won_value
    FROM users u LEFT JOIN quotes q ON q.user_id = u.id WHERE u.role = 'customer' GROUP BY u.id ORDER BY u.id DESC`).all();
  res.json({ quotes, customers, pricing: getPricing(), statuses: STATUSES });
});

app.patch('/api/admin/quotes/:id', needAdmin, (req, res) => {
  const q = db.prepare('SELECT * FROM quotes WHERE id = ?').get(Number(req.params.id));
  if (!q) return res.status(404).json({ error: 'not_found' });
  const status = STATUSES.includes(req.body.status) ? req.body.status : q.status;
  const offer = req.body.offer === '' || req.body.offer == null ? q.offer : Math.max(0, Number(req.body.offer) || 0);
  if (status === 'offered' && !offer) return res.status(400).json({ error: 'offer_required' });
  db.prepare("UPDATE quotes SET status = ?, offer = ?, owner_note = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, offer, clean(req.body.owner_note ?? q.owner_note, 2000), q.id);
  res.json({ ok: true });
});

app.put('/api/admin/pricing', needAdmin, (req, res) => {
  const b = req.body, cur = getPricing();
  const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
  const next = {
    currency: cur.currency,
    margin: num(b.margin, 0, 1, cur.margin),
    marketFactor: num(b.marketFactor, 0.3, 3, cur.marketFactor),
    rates: Object.fromEntries(Object.keys(DEFAULT_PRICING.rates).map((k) => [k, num(b.rates?.[k], 0.5, 500, cur.rates[k])]))
  };
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run('pricing', JSON.stringify(next));
  res.json(next);
});

// ------------------------------------------------------------------ static
const vendor = (p) => path.join(ROOT, 'node_modules', p);
app.use('/vendor/three', express.static(vendor('three'), { maxAge: '7d' }));
app.use('/vendor/lenis', express.static(path.join(vendor('lenis'), 'dist'), { maxAge: '7d' }));
app.use('/vendor/fonts/changa', express.static(vendor('@fontsource/changa'), { maxAge: '30d' }));
app.use('/vendor/fonts/plex', express.static(vendor('@fontsource/ibm-plex-sans-arabic'), { maxAge: '30d' }));
app.use('/shared', express.static(path.join(ROOT, 'shared')));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now()), 3600e3).unref();

app.listen(PORT, () => console.log(`  Process Atlas running at http://localhost:${PORT}`));
