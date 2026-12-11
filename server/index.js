// Nihongo Global API — zero-framework Node server (Postgres in production, SQLite locally)
'use strict';
const http = require('http'), crypto = require('crypto');
const PORT = process.env.PORT || 8787;
const SECRET = process.env.APP_SECRET || 'dev-secret-change-me';
const TRIAL_DAYS = +(process.env.TRIAL_DAYS || 3);
const STRIPE = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WH = process.env.STRIPE_WEBHOOK_SECRET || '';
const APP_URL = process.env.APP_URL || 'https://talukdershorifs-boop.github.io/kanji-no-kagi/';
const DAY = 864e5;
const DEFAULT_PLANS = [
  { id: 'free', name: 'Free', yen: 0, days: 0 },
  { id: 'basic', name: 'Basic', yen: 680, days: 30 },
  { id: 'pro', name: 'Pro', yen: 1480, days: 30, best: true },
  { id: 'ultimate', name: 'Ultimate', yen: 2980, days: 30 },
  { id: 'pro_year', name: 'Pro (1 year)', yen: 14800, days: 365 },
  { id: 'school', name: 'School', yen: 9800, days: 30 }
];

/* ---------------- database ---------------- */
let db;
async function initDb() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false }, max: 5 });
    db = { q: async (s, p = []) => (await pool.query(s, p)).rows, kind: 'pg' };
  } else {
    const { DatabaseSync } = require('node:sqlite');
    const d = new DatabaseSync(process.env.SQLITE_FILE || ':memory:');
    db = {
      q: async (s, p = []) => {
        const st = d.prepare(s.replace(/\$(\d+)/g, '?$1'));
        const args = p.map(v => (typeof v === 'boolean' ? (v ? 1 : 0) : v));
        return /^\s*(select|with)|returning/i.test(s) ? st.all(...args) : (st.run(...args), []);
      }, kind: 'sqlite'
    };
  }
  const T = [
    `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, email TEXT, name TEXT, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student', lang TEXT, native TEXT, trial_end BIGINT, sub_until BIGINT DEFAULT 0, plan TEXT DEFAULT 'free', created BIGINT, state TEXT, bio TEXT, active INTEGER DEFAULT 1, last_seen BIGINT)`,
    `CREATE TABLE IF NOT EXISTS slots (id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, start BIGINT NOT NULL, dur INTEGER NOT NULL, price INTEGER DEFAULT 0, title TEXT, level TEXT, capacity INTEGER DEFAULT 1, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, slot_id TEXT NOT NULL, student_id TEXT NOT NULL, teacher_id TEXT NOT NULL, status TEXT NOT NULL, note TEXT, room TEXT, created BIGINT, updated BIGINT)`,
    `CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, ref TEXT, amount INTEGER, status TEXT, created BIGINT)`
  ];
  T.push(`CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, at BIGINT, actor TEXT, action TEXT, target TEXT, detail TEXT)`,
    `CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, booking_id TEXT UNIQUE, student_id TEXT, teacher_id TEXT, rating INTEGER, comment TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, user_id TEXT NOT NULL, body TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, body TEXT, link TEXT, created BIGINT, seen INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS orgs (id TEXT PRIMARY KEY, name TEXT, owner_id TEXT UNIQUE, seats INTEGER DEFAULT 0, until BIGINT DEFAULT 0, code TEXT UNIQUE, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS tr_cache (lang TEXT, h TEXT, src TEXT, out TEXT, created BIGINT, PRIMARY KEY (lang, h))`,
    `CREATE TABLE IF NOT EXISTS media (k TEXT PRIMARY KEY, txt TEXT, img TEXT, mime TEXT, by_name TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS tts_cache (h TEXT PRIMARY KEY, audio TEXT, mime TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS voices (k TEXT PRIMARY KEY, txt TEXT, audio TEXT, mime TEXT, by_id TEXT, by_name TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS org_meets (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, title TEXT, start BIGINT, dur INTEGER, by_id TEXT, reminded INTEGER DEFAULT 0, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS org_tasks (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, ch_id TEXT, title TEXT, due BIGINT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS meet_joins (meet_id TEXT, user_id TEXT, at BIGINT, PRIMARY KEY (meet_id, user_id))`,
    `CREATE TABLE IF NOT EXISTS ticket_msgs (id TEXT PRIMARY KEY, report_id TEXT NOT NULL, user_id TEXT, admin INTEGER DEFAULT 0, body TEXT, imgs TEXT, created BIGINT)`,
    `CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user_id TEXT, cat TEXT, subject TEXT, body TEXT, imgs TEXT, page TEXT, ua TEXT, ver TEXT, status TEXT, reply TEXT, created BIGINT, updated BIGINT)`);
  for (const s of T) await db.q(s);
  for (const ix of ['users(org_id)', 'users(role)', 'users(last_seen)', 'notices(user_id, created)', 'payments(user_id)', 'payments(status)', 'bookings(student_id)', 'bookings(teacher_id)', 'bookings(slot_id)', 'slots(start)', 'slots(teacher_id)', 'audit(actor, at)', 'audit(at)', 'reports(user_id)', 'ticket_msgs(report_id)', 'org_meets(org_id, start)'])
    try { await db.q(`CREATE INDEX IF NOT EXISTS ix_${ix.replace(/[^a-z_]/g, '_')} ON ${ix}`); } catch (_) {}
  for (const [t, c] of [['users', 'photo TEXT'], ['users', 'langs TEXT'], ['users', 'skills TEXT'], ['users', 'price INTEGER'], ['users', 'meet TEXT'], ['slots', 'meet TEXT'], ['bookings', 'tnote TEXT'], ['bookings', 'reason TEXT'], ['slots', 'platform TEXT'], ['slots', 'materials TEXT'], ['slots', 'descr TEXT'], ['bookings', 'attended BIGINT'], ['bookings', 'tjoined BIGINT'], ['payments', 'method TEXT'], ['payments', 'txn TEXT'], ['payments', 'note TEXT'], ['payments', 'updated BIGINT'], ['users', 'tv INTEGER DEFAULT 0'], ['users', 'xpt BIGINT DEFAULT 0'], ['users', 'pts BIGINT DEFAULT 0'], ['users', 'pday TEXT'], ['users', 'pday_xp INTEGER DEFAULT 0'], ['users', 'ref_by TEXT'], ['users', 'ref_paid INTEGER DEFAULT 0'], ['users', 'bday TEXT'], ['users', 'bstreak INTEGER DEFAULT 0'], ['users', 'org_id TEXT'], ['users', 'agreed_at BIGINT'], ['users', 'job_title TEXT'], ['users', 'terms_ver TEXT']]) {
    try { await db.q(`ALTER TABLE ${t} ADD COLUMN ${c}`); } catch (_) { /* already exists */ }
  }
  await loadConfig();
  const prune = () => db.q('DELETE FROM audit WHERE at<$1', [Date.now() - 365 * DAY]).catch(() => {}); prune(); setInterval(prune, DAY);
  // developer / admin account from environment
  const login = (process.env.DEV_LOGIN || 'developer').toLowerCase(), pw = process.env.DEV_PASSWORD;
  if (pw) {
    const ex = await db.q('SELECT id FROM users WHERE login=$1', [login]);
    if (!ex.length) await db.q('INSERT INTO users (id,login,email,name,pass,role,trial_end,sub_until,plan,created) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [uid(), login, process.env.DEV_EMAIL || '', 'Developer', hashPw(pw), 'dev', Date.now(), Date.now() + 3650 * DAY, 'ultimate', Date.now()]);
    else await db.q('UPDATE users SET pass=$1, role=$2 WHERE login=$3', [hashPw(pw), 'dev', login]);
  }
}

/* ---------------- site config (editable by admin / developer) ---------------- */
const CFG_DEFAULT = { app_name: 'Manabi', announce: '', pay_info: '', signup_open: true, maintenance: false, trial_days: TRIAL_DAYS, plans: DEFAULT_PLANS, support: '', pay_methods: [
  { id: 'bank', name: '銀行振込 Bank transfer (Japan)', info: '', on: true }, { id: 'paypay', name: 'PayPay', info: '', on: false },
  { id: 'wise', name: 'Wise', info: '', on: false }, { id: 'bkash', name: 'bKash (Bangladesh)', info: '', on: false }, { id: 'paypal', name: 'PayPal', info: '', on: false }] };
let CFG = { ...CFG_DEFAULT };
async function loadConfig() { const rows = await db.q('SELECT k, v FROM config'); CFG = { ...CFG_DEFAULT }; for (const r of rows) { try { CFG[r.k] = JSON.parse(r.v); } catch (_) {} } }
const PLANS_ = () => (Array.isArray(CFG.plans) && CFG.plans.length ? CFG.plans : DEFAULT_PLANS);
async function audit(actor, action, target, detail) { try { await db.q('INSERT INTO audit (id,at,actor,action,target,detail) VALUES ($1,$2,$3,$4,$5,$6)', [uid(), Date.now(), actor, action, target || '', JSON.stringify(detail || {}).slice(0, 2000)]); } catch (_) {} }
/* ---------------- helpers ---------------- */
const uid = () => crypto.randomUUID();
function hashPw(p) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(p, salt, 64).toString('hex'); }
function checkPw(p, h) { const [salt, k] = String(h).split(':'); if (!k) return false; const a = Buffer.from(k, 'hex'), b = crypto.scryptSync(p, salt, 64); return a.length === b.length && crypto.timingSafeEqual(a, b); }
const b64 = s => Buffer.from(s).toString('base64url');
function sign(obj) { const p = b64(JSON.stringify(obj)); return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('base64url'); }
function verify(tok) {
  if (!tok) return null; const [p, s] = tok.split('.'); if (!p || !s) return null;
  const e = crypto.createHmac('sha256', SECRET).update(p).digest('base64url');
  if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.exp > Date.now() ? o : null; } catch (_) { return null; }
}
const STAFF = ['teacher', 'admin', 'dev'], ADMIN = ['admin', 'dev'];
function pub(u) {
  if (!u) return null; const _p = { pts: +u.pts || 0, xpt: +u.xpt || 0 }; const now = Date.now();
  const access = STAFF.includes(u.role) || +u.sub_until > now ? 'full' : +u.trial_end > now ? 'trial' : 'expired';
  return { ..._p, id: u.id, login: u.login, email: u.email, name: u.name, role: u.role, lang: u.lang, native: u.native, plan: u.plan, org_id: u.org_id || null, trial_end: +u.trial_end, sub_until: +u.sub_until, bio: u.bio, photo: u.photo, langs: u.langs, skills: u.skills, price: u.price == null ? null : +u.price, meet: u.meet, terms_ver: u.terms_ver || null, access, state: u.state ? safeJson(u.state) : null };
}
const safeJson = s => { try { return JSON.parse(s) } catch (_) { return null } };
const clean = (s, n = 200) => String(s == null ? '' : s).trim().slice(0, n);
const hits = new Map();
function limited(ip, key, max = 20, win = 10 * 60e3) { const k = ip + key, now = Date.now(); const a = (hits.get(k) || []).filter(t => now - t < win); a.push(now); hits.set(k, a); return a.length > max; }

/* ---------------- stripe (optional) ---------------- */
async function stripeCheckout({ name, yen, ref, user, kind }) {
  const body = new URLSearchParams({
    mode: 'payment', 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'jpy',
    'line_items[0][price_data][unit_amount]': String(yen), 'line_items[0][price_data][product_data][name]': name,
    success_url: APP_URL + '#paid', cancel_url: APP_URL + '#plans', client_reference_id: ref, 'metadata[kind]': kind, 'metadata[ref]': ref, 'metadata[user]': user.id,
    ...(user.email ? { customer_email: user.email } : {})
  });
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: 'Bearer ' + STRIPE, 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const j = await r.json(); if (!r.ok) throw new Error(j.error && j.error.message || 'stripe error'); return j.url;
}
function stripeVerify(raw, sig) {
  if (!STRIPE_WH || !sig) return false; const parts = Object.fromEntries(sig.split(',').map(x => x.split('=')));
  const e = crypto.createHmac('sha256', STRIPE_WH).update(parts.t + '.' + raw).digest('hex');
  return parts.v1 && parts.v1.length === e.length && crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(e)) && Math.abs(Date.now() / 1000 - +parts.t) < 600;
}
async function applyPayment(kind, ref, userId) {
  if (kind === 'plan') {
    const p = PLANS_().find(x => x.id === ref); const [u] = await db.q('SELECT * FROM users WHERE id=$1', [userId]); if (!p || !u) return;
    const base = Math.max(Date.now(), +u.sub_until || 0);
    await db.q('UPDATE users SET sub_until=$1, plan=$2 WHERE id=$3', [base + p.days * DAY, p.id, userId]);
  } else if (kind === 'org') {
    const [oid, mode, a1, a2] = String(ref).split('|'); const [o] = await db.q('SELECT * FROM orgs WHERE id=$1', [oid]); if (!o) return;
    if (mode === 'renew') { const base = Math.max(Date.now(), +o.until || 0); await db.q('UPDATE orgs SET seats=$1, until=$2 WHERE id=$3', [Math.max(+a1, 1), base + (+a2) * 30 * DAY, oid]); }
    else if (mode === 'add') await db.q('UPDATE orgs SET seats=seats+$1 WHERE id=$2', [Math.max(+a1, 1), oid]);
    await orgSync(oid);
  } else if (kind === 'booking') {
    await db.q(`UPDATE bookings SET status='paid', updated=$1 WHERE id=$2 AND status IN ('approved','payment_pending')`, [Date.now(), ref]);
  }
}

async function notify(userId, body, link) { try { await db.q('INSERT INTO notices (id,user_id,body,link,created,seen) VALUES ($1,$2,$3,$4,$5,0)', [uid(), userId, clean(body, 300), clean(link, 120), Date.now()]); } catch (_) {} }
const fmtD = ms => new Date(+ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') + ' JST';
/* ---------------- routes ---------------- */
const R = [];
const route = (m, path, fn, auth) => R.push({ m, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, auth });

route('GET', '/api/health', async () => ({ ok: true, db: db.kind, stripe: !!STRIPE }));
route('GET', '/api/plans', async () => ({ plans: PLANS_(), trial_days: +CFG.trial_days, stripe: !!STRIPE, pay_info: CFG.pay_info }));
route('GET', '/api/config', async () => ({ app_name: CFG.app_name, announce: CFG.announce, pay_info: CFG.pay_info, signup_open: CFG.signup_open, maintenance: CFG.maintenance, trial_days: +CFG.trial_days, plans: PLANS_(), support: CFG.support, theme: CFG.theme || 'fuji', stripe: !!STRIPE, legal: CFG.legal || {}, strong_protect: !!CFG.strong_protect, tts: ttsOn(), pay_methods: (CFG.pay_methods || []).filter(m => m.on).map(m => ({ id: m.id, name: m.name, info: m.info })) }));
route('GET', '/api/admin/config', async ({ me }) => { if (!ADMIN.includes(me.role)) throw [403, 'forbidden']; const ak = CFG.ai_keys || {}; return { ...CFG, ai_keys: Object.fromEntries(['GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'NVIDIA_API_KEY', 'GROQ_API_KEY', 'GEMINI_MODELS', 'AZURE_TTS_KEY', 'AZURE_TTS_REGION', 'AZURE_TTS_VOICE'].map(k => [k, process.env[k] ? 'env' : ak[k] ? (['GEMINI_MODELS', 'AZURE_TTS_REGION', 'AZURE_TTS_VOICE'].includes(k) ? ak[k] : 'set') : ''])), alert: { tg_token: TG().token ? 'set' : '', tg_chat: (CFG.alert || {}).tg_chat || '' }, stripe: !!STRIPE, tutor_on: aiOn(), tts_on: ttsOn() }; }, 1);
route('POST', '/api/admin/alert_test', async ({ me }) => { if (!ADMIN.includes(me.role)) throw [403, 'forbidden']; const t = TG(); if (!t.token || !t.chat) throw [400, 'not_set']; await alertOwner('✅ Manabi: test message — alerts are working.'); return { ok: true }; }, 1);
route('PATCH', '/api/admin/config', async ({ me, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const keys = ['org', 'theme', 'alert', 'ai_keys', 'legal', 'strong_protect', 'rewards_on', 'xp_daily_cap', 'reward_max_days', 'ref_pts', 'tutor_daily', 'app_name', 'announce', 'pay_info', 'signup_open', 'maintenance', 'trial_days', 'plans', 'support', 'pay_methods'];
  for (const k of keys) if (body[k] !== undefined) {
    let v = body[k];
    if (k === 'plans') { if (!Array.isArray(v)) throw [400, 'bad_plans']; v = v.map(p => ({ id: clean(p.id, 30), name: clean(p.name, 40), yen: Math.max(0, +p.yen || 0), days: Math.max(0, +p.days || 0), best: !!p.best })).filter(p => p.id); }
    if (k === 'trial_days') v = Math.min(60, Math.max(0, +v || 0));
    if (k === 'tutor_daily') v = Math.min(500, Math.max(0, +v || 0));
    if (['xp_daily_cap', 'reward_max_days', 'ref_pts'].includes(k)) v = Math.min(100000, Math.max(0, +v || 0));
    if (k === 'rewards_on' || k === 'strong_protect') v = !!v;
    if (k === 'theme') v = ['fuji', 'ai', 'sakura', 'matcha', 'sora'].includes(v) ? v : 'fuji';
    if (k === 'alert') { const old = CFG.alert || {}; const nv = { ...old }; for (const kk of ['tg_token', 'tg_chat']) { const x = v && typeof v[kk] === 'string' ? v[kk].trim() : ''; if (x === '-') delete nv[kk]; else if (x && x !== 'set') nv[kk] = x.slice(0, 200); } v = nv; }
    if (k === 'ai_keys') { const old = CFG.ai_keys || {}; const nv = { ...old }; for (const kk of ['GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'NVIDIA_API_KEY', 'GROQ_API_KEY', 'GEMINI_MODELS', 'AZURE_TTS_KEY', 'AZURE_TTS_REGION', 'AZURE_TTS_VOICE']) { const x = v && typeof v[kk] === 'string' ? v[kk].trim() : ''; if (x === '-') delete nv[kk]; else if (x && x !== 'set' && x !== 'env') nv[kk] = x.slice(0, 300); } v = nv; }
    if (k === 'legal') { v = v && typeof v === 'object' ? { name: clean(v.name, 120), rep: clean(v.rep, 80), addr: clean(v.addr, 200), tel: clean(v.tel, 40), mail: clean(v.mail, 120), hours: clean(v.hours, 80), fee: clean(v.fee, 40), invoice: clean(v.invoice, 20), hide: !!v.hide } : {}; }
    if (k === 'pay_methods') { if (!Array.isArray(v)) throw [400, 'bad_methods']; v = v.slice(0, 12).map(m => ({ id: clean(m.id, 20), name: clean(m.name, 60), info: clean(m.info, 1500), on: !!m.on })).filter(m => m.id); }
    await db.q('INSERT INTO config (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = $2', [k, JSON.stringify(v)]);
  }
  await loadConfig(); await audit(me.login, 'config', '', { ...body, ai_keys: body.ai_keys ? '(updated)' : undefined, alert: body.alert ? '(updated)' : undefined }); return { ok: true };
}, 1);
route('GET', '/api/admin/audit', async ({ me }) => { if (!ADMIN.includes(me.role)) throw [403, 'forbidden']; return { audit: (await db.q('SELECT * FROM audit ORDER BY at DESC LIMIT 300')).map(r => ({ ...r, at: +r.at })) }; }, 1);
route('GET', '/api/admin/export', async ({ me }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const rows = await db.q('SELECT login,name,role,plan,trial_end,sub_until,created,last_seen,active FROM users ORDER BY created');
  const iso = v => (+v ? new Date(+v).toISOString() : '');
  const csv = ['login,name,role,plan,trial_end,sub_until,created,last_seen,active'].concat(rows.map(r => [r.login, r.name, r.role, r.plan, iso(r.trial_end), iso(r.sub_until), iso(r.created), iso(r.last_seen), r.active].map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(','))).join('\n');
  return { csv };
}, 1);
route('DELETE', '/api/admin/users/:id', async ({ me, params }) => {
  if (me.role !== 'dev') throw [403, 'forbidden']; if (params.id === me.id) throw [400, 'self'];
  await db.q('DELETE FROM bookings WHERE student_id=$1 OR teacher_id=$1', [params.id]); await db.q('DELETE FROM slots WHERE teacher_id=$1', [params.id]); await db.q('DELETE FROM users WHERE id=$1', [params.id]);
  await audit(me.login, 'delete_user', params.id); return { ok: true };
}, 1);

route('POST', '/api/signup', async ({ body, ip }) => {
  if (limited(ip, 'signup', 10)) throw [429, 'too_many'];
  if (CFG.signup_open === false) throw [403, 'signup_closed'];
  const login = clean(body.email || body.login, 120).toLowerCase(), pw = String(body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) throw [400, 'bad_email'];
  if (pw.length < 8) throw [400, 'short_password'];
  if (body.agree !== true) throw [400, 'must_agree'];
  if (body.as === 'company' && !clean(body.org_name, 80)) throw [400, 'name'];
  if ((await db.q('SELECT id FROM users WHERE login=$1', [login])).length) throw [409, 'exists'];
  const role = body.as === 'teacher' ? 'teacher_pending' : 'student';
  const refc = clean(body.ref, 12).toLowerCase().replace(/[^0-9a-f]/g, ''); let refBy = null;
  if (refc.length >= 6) { const [r] = await db.q('SELECT id FROM users WHERE id LIKE $1 LIMIT 1', [refc + '%']); if (r) refBy = r.id; }
  const u = { id: uid(), login, email: login, name: clean(body.name, 80) || login.split('@')[0], pass: hashPw(pw), role, native: clean(body.native, 10), trial_end: Date.now() + (+CFG.trial_days) * DAY };
  await db.q('INSERT INTO users (id,login,email,name,pass,role,native,trial_end,sub_until,plan,created,last_seen) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10,$10)',
    [u.id, u.login, u.email, u.name, u.pass, u.role, u.native, u.trial_end, 'free', Date.now()]);
  if (refBy) await db.q('UPDATE users SET ref_by=$1 WHERE id=$2', [refBy, u.id]);
  await db.q('UPDATE users SET agreed_at=$1, terms_ver=$2 WHERE id=$3', [Date.now(), clean(body.terms_ver, 20), u.id]);
  await audit(login, 'agree_terms', clean(body.terms_ver, 20), { minor: !!body.minor });
  if (body.as === 'company') { const oid = uid(), code = crypto.randomBytes(5).toString('hex').toUpperCase(); await db.q('INSERT INTO orgs (id,name,owner_id,seats,until,code,created) VALUES ($1,$2,$3,0,0,$4,$5)', [oid, clean(body.org_name, 80), u.id, code, Date.now()]); await db.q('UPDATE users SET job_title=$1 WHERE id=$2', [clean(body.job_title, 40), u.id]); await audit(login, 'org_create', oid, { name: clean(body.org_name, 80) }); }
  const [row] = await db.q('SELECT * FROM users WHERE id=$1', [u.id]);
  return { token: sign({ uid: u.id, tv: 0, exp: Date.now() + 60 * DAY }), user: pub(row) };
});
const FAILS = new Map();
route('POST', '/api/login', async ({ body, ip, ua }) => {
  if (limited(ip, 'login', 30)) throw [429, 'too_many'];
  const oc = clean(body.org_code, 20).toLowerCase().replace(/[^0-9a-f]/g, ''); const raw = clean(body.login || body.email, 120).toLowerCase();
  const login = oc && !raw.includes('@') && !raw.includes('.') ? oc.slice(0, 6) + '.' + raw : raw;
  const [u] = await db.q('SELECT * FROM users WHERE login=$1', [login]);
  const lk = FAILS.get(login) || []; const recent = lk.filter(t => Date.now() - t < 15 * 60e3);
  if (recent.length >= 10) throw [429, 'locked'];
  if (!u || !checkPw(String(body.password || ''), u.pass)) { recent.push(Date.now()); FAILS.set(login, recent); if (u) await audit(login, 'login_failed', ip, {}); throw [401, 'wrong_login']; }
  if (!+u.active) throw [403, 'disabled'];
  FAILS.delete(login);
  await db.q('UPDATE users SET last_seen=$1 WHERE id=$2', [Date.now(), u.id]);
  await audit(u.login, 'login', ip, { ua: clean(ua, 160) });
  return { token: sign({ uid: u.id, tv: +u.tv || 0, exp: Date.now() + 60 * DAY }), user: pub(u) };
});
route('GET', '/api/me', async ({ me }) => ({ user: pub(me) }), 1);
route('PATCH', '/api/me', async ({ me, body }) => {
  const f = { name: clean(body.name, 80) || me.name, lang: clean(body.lang, 10) || me.lang, native: clean(body.native, 10) || me.native, bio: body.bio != null ? clean(body.bio, 1000) : me.bio, state: body.state != null ? JSON.stringify(body.state).slice(0, 200000) : me.state };
  await db.q('UPDATE users SET name=$1, lang=$2, native=$3, bio=$4, state=$5, last_seen=$6 WHERE id=$7', [f.name, f.lang, f.native, f.bio, f.state, Date.now(), me.id]);
  if (body.state != null) await creditXP(me, safeJson(me.state) || {}, body.state);
  let newTok;
  if (body.password) { if (String(body.password).length < 8) throw [400, 'short_password']; const tv = (+me.tv || 0) + 1; await db.q('UPDATE users SET pass=$1, tv=$2 WHERE id=$3', [hashPw(String(body.password)), tv, me.id]); newTok = sign({ uid: me.id, tv, exp: Date.now() + 60 * DAY }); await audit(me.login, 'password_change', '', {}); }
  if (STAFF.includes(me.role)) {
    const url = s => { s = clean(s, 400); return /^https:\/\//.test(s) ? s : ''; };
    if (body.photo !== undefined) await db.q('UPDATE users SET photo=$1 WHERE id=$2', [url(body.photo), me.id]);
    if (body.meet !== undefined) await db.q('UPDATE users SET meet=$1 WHERE id=$2', [url(body.meet), me.id]);
    if (body.langs !== undefined) await db.q('UPDATE users SET langs=$1 WHERE id=$2', [clean(body.langs, 200), me.id]);
    if (body.skills !== undefined) await db.q('UPDATE users SET skills=$1 WHERE id=$2', [clean(body.skills, 300), me.id]);
    if (body.price !== undefined) await db.q('UPDATE users SET price=$1 WHERE id=$2', [Math.max(0, +body.price || 0), me.id]);
  }
  const [u] = await db.q('SELECT * FROM users WHERE id=$1', [me.id]); return { user: pub(u), token: newTok };
}, 1);
route('POST', '/api/logout_all', async ({ me }) => { const tv = (+me.tv || 0) + 1; await db.q('UPDATE users SET tv=$1 WHERE id=$2', [tv, me.id]); await audit(me.login, 'logout_all', '', {}); return { token: sign({ uid: me.id, tv, exp: Date.now() + 60 * DAY }) }; }, 1);
/* ---- consent, data export, self-delete, password reset (APPI / launch) ---- */
route('POST', '/api/me/agree', async ({ me, body }) => { const v = clean(body.ver, 20); await db.q('UPDATE users SET agreed_at=$1, terms_ver=$2 WHERE id=$3', [Date.now(), v, me.id]); await audit(me.login, 'agree_terms', v, {}); return { ok: true }; }, 1);
route('GET', '/api/me/export', async ({ me }) => {
  const q = (sql) => db.q(sql, [me.id]).catch(() => []);
  const [u] = await q('SELECT * FROM users WHERE id=$1'); delete u.pass; delete u.tv;
  return { exported_at: new Date().toISOString(), user: { ...u, state: safeJson(u.state) }, payments: await q('SELECT id,kind,ref,amount,status,method,created FROM payments WHERE user_id=$1'), bookings: await q('SELECT * FROM bookings WHERE student_id=$1 OR teacher_id=$1'), reports: await q('SELECT id,cat,subject,body,status,reply,created FROM reports WHERE user_id=$1'), notices: await q('SELECT body,link,created FROM notices WHERE user_id=$1'), logins: await db.q(`SELECT at,action,target FROM audit WHERE actor=$1 AND action IN ('login','login_failed','password_change','logout_all','agree_terms')`, [me.login]).catch(() => []) };
}, 1);
route('POST', '/api/me/delete', async ({ me, body }) => {
  if (!checkPw(String(body.password || ''), me.pass)) throw [401, 'wrong_password'];
  if (me.role === 'dev') throw [400, 'owner_account'];
  const now = Date.now();
  const busy = await db.q(`SELECT b.id FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE b.teacher_id=$1 AND s.start>$2 AND b.status IN ('confirmed','approved','paid','payment_pending')`, [me.id, now]);
  if (busy.length) throw [400, 'has_classes'];
  for (const sql of ['DELETE FROM bookings WHERE student_id=$1 AND status NOT IN (\'confirmed\',\'paid\')', 'DELETE FROM slots WHERE teacher_id=$1', 'DELETE FROM notices WHERE user_id=$1', 'DELETE FROM ticket_msgs WHERE user_id=$1', 'DELETE FROM reports WHERE user_id=$1']) await db.q(sql, [me.id]).catch(() => {});
  await db.q(`UPDATE payments SET user_id=$1 WHERE user_id=$2`, ['deleted:' + me.id.slice(0, 6), me.id]).catch(() => {});
  await db.q('DELETE FROM users WHERE id=$1', [me.id]);
  await audit('deleted:' + me.id.slice(0, 6), 'self_delete', '', {}); await db.q(`UPDATE audit SET actor=$1 WHERE actor=$2`, ['deleted:' + me.id.slice(0, 6), me.login]).catch(() => {});
  return { ok: true };
}, 1);
const MAILKEY = () => process.env.RESEND_API_KEY || '', MAILFROM = () => process.env.MAIL_FROM || '';
async function sendMail(to, subject, text) { if (!MAILKEY() || !MAILFROM()) return false; try { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + MAILKEY(), 'Content-Type': 'application/json' }, body: JSON.stringify({ from: MAILFROM(), to: [to], subject, text }) }); return r.ok; } catch (_) { return false; } }
const phash = u => crypto.createHash('sha256').update(String(u.pass)).digest('hex').slice(0, 16);
route('POST', '/api/forgot', async ({ body, ip }) => {
  if (limited(ip, 'forgot', 5, 3600e3)) throw [429, 'too_many'];
  const login = clean(body.login, 120).toLowerCase(), contact = clean(body.contact, 200);
  const [u] = await db.q('SELECT * FROM users WHERE login=$1 OR email=$1', [login]);
  if (u && u.email && /@/.test(u.email) && MAILKEY()) {
    const tok = sign({ rid: u.id, ph: phash(u), exp: Date.now() + 30 * 60e3 });
    const ok = await sendMail(u.email, 'Manabi — password reset / パスワード再設定', `パスワード再設定はこちら（30分有効）\nReset your password (valid 30 min):\n${APP_URL}#reset=${tok}\n\nIf you did not ask for this, ignore this email.`);
    if (ok) { await audit(u.login, 'pw_reset_mail', ip, {}); return { ok: true, mode: 'mail' }; }
  }
  if (u) { const id = uid(); await db.q('INSERT INTO reports (id,user_id,cat,subject,body,imgs,page,ua,ver,status,created) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [id, u.id, 'login', 'Password reset request', 'Contact: ' + contact, '[]', 'forgot', '', '', 'open', Date.now()]); const admins = await db.q(`SELECT id FROM users WHERE role IN ('admin','dev') AND active=1`); for (const a of admins) await notify(a.id, '@report ' + u.name + ' — password reset', '#admin'); await alertOwner(`🔑 Password reset request\n👤 ${u.name} (${u.login})\n📞 ${contact}`); }
  return { ok: true, mode: 'staff' }; // same answer whether or not the account exists
});
route('POST', '/api/reset', async ({ body, ip }) => {
  if (limited(ip, 'reset', 10, 3600e3)) throw [429, 'too_many'];
  const t = verify(String(body.token || '')); if (!t || !t.rid) throw [400, 'link_expired'];
  const [u] = await db.q('SELECT * FROM users WHERE id=$1', [t.rid]); if (!u || phash(u) !== t.ph) throw [400, 'link_expired'];
  const pw = String(body.password || ''); if (pw.length < 8) throw [400, 'short_password'];
  const tv = (+u.tv || 0) + 1; await db.q('UPDATE users SET pass=$1, tv=$2 WHERE id=$3', [hashPw(pw), tv, u.id]); await audit(u.login, 'password_change', ip, { via: 'reset' });
  return { token: sign({ uid: u.id, tv, exp: Date.now() + 60 * DAY }), user: pub({ ...u, tv }) };
});
route('GET', '/api/me/logins', async ({ me }) => ({ logins: (await db.q(`SELECT at, action, target, detail FROM audit WHERE actor=$1 AND action IN ('login','login_failed','password_change','logout_all') ORDER BY at DESC LIMIT 15`, [me.login])).map(x => ({ at: +x.at, action: x.action, ip: String(x.target || '').replace(/\d+$/, '*'), ua: (safeJson(x.detail) || {}).ua || '' })) }), 1);

route('POST', '/api/subscribe', async ({ me, body }) => {
  const p = PLANS_().find(x => x.id === body.plan && x.yen > 0); if (!p) throw [400, 'bad_plan'];
  const ref = uid();
  await db.q('INSERT INTO payments (id,user_id,kind,ref,amount,status,created) VALUES ($1,$2,$3,$4,$5,$6,$7)', [ref, me.id, 'plan', p.id, p.yen, 'pending', Date.now()]);
  if (STRIPE) return { url: await stripeCheckout({ name: 'Manabi ' + p.name, yen: p.yen, ref: p.id, user: me, kind: 'plan' }) };
  return { manual: true, ref, plan: p, methods: (CFG.pay_methods || []).filter(m => m.on) };
}, 1);
route('GET', '/api/payments/mine', async ({ me }) => ({ payments: (await db.q('SELECT * FROM payments WHERE user_id=$1 ORDER BY created DESC LIMIT 50', [me.id])).map(p => ({ ...p, amount: +p.amount, created: +p.created })) }), 1);
route('POST', '/api/payments/:id/submit', async ({ me, params, body }) => {
  const [p] = await db.q('SELECT * FROM payments WHERE id=$1', [params.id]); if (!p || p.user_id !== me.id) throw [404, 'not_found'];
  if (!['pending', 'submitted'].includes(p.status)) throw [400, 'bad_state'];
  await db.q(`UPDATE payments SET status='submitted', method=$1, txn=$2, note=$3, updated=$4 WHERE id=$5`, [clean(body.method, 20), clean(body.txn, 120), clean(body.note, 500), Date.now(), p.id]);
  if (p.kind === 'booking') { const [b] = await db.q('SELECT teacher_id FROM bookings WHERE id=$1', [p.ref]); if (b) await notify(b.teacher_id, '@pay_sent ' + me.name + ' · ' + clean(body.method, 20) + ' ' + clean(body.txn, 60), '#teach'); }
  return { ok: true };
}, 1);
route('GET', '/api/admin/payments', async ({ me, query }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const st = ['pending', 'submitted', 'paid', 'rejected'].includes(query.status) ? query.status : null;
  const rows = await db.q(`SELECT p.*, u.name, u.login FROM payments p JOIN users u ON u.id=p.user_id ${st ? 'WHERE p.status=$1' : ''} ORDER BY p.created DESC LIMIT 300`, st ? [st] : []);
  return { payments: rows.map(p => ({ ...p, amount: +p.amount, created: +p.created, updated: +p.updated || null })) };
}, 1);
route('POST', '/api/admin/payments/:id/:act', async ({ me, params, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const [p] = await db.q('SELECT * FROM payments WHERE id=$1', [params.id]); if (!p) throw [404, 'not_found'];
  if (params.act === 'approve') { if (p.status === 'paid') throw [400, 'bad_state']; await applyPayment(p.kind, p.ref, p.user_id); await db.q(`UPDATE payments SET status='paid', updated=$1 WHERE id=$2`, [Date.now(), p.id]); await notify(p.user_id, '@pay_ok ¥' + p.amount, p.kind === 'plan' ? '#plans' : '#classes'); }
  else if (params.act === 'reject') { await db.q(`UPDATE payments SET status='rejected', note=$1, updated=$2 WHERE id=$3`, [clean(body.reason, 300), Date.now(), p.id]); await notify(p.user_id, '@pay_rej ' + clean(body.reason, 200), '#plans'); }
  else throw [404, 'bad_action'];
  await audit(me.login, 'payment_' + params.act, p.id, { amount: p.amount, kind: p.kind }); return { ok: true };
}, 1);
route('GET', '/api/notices', async ({ me }) => { const n = await db.q('SELECT * FROM notices WHERE user_id=$1 ORDER BY created DESC LIMIT 50', [me.id]); return { notices: n.map(x => ({ ...x, created: +x.created, seen: +x.seen })), unread: n.filter(x => !+x.seen).length }; }, 1);
route('POST', '/api/notices/read', async ({ me }) => { await db.q('UPDATE notices SET seen=1 WHERE user_id=$1', [me.id]); return { ok: true }; }, 1);
route('POST', '/api/stripe/webhook', async ({ raw, headers }) => {
  if (!stripeVerify(raw, headers['stripe-signature'])) throw [400, 'bad_signature'];
  const ev = JSON.parse(raw);
  const o = ev.data.object || {}, m = o.metadata || {};
  // konbini / bank transfer finish later: grant access only once the money is actually paid
  if ((ev.type === 'checkout.session.completed' && o.payment_status === 'paid') || ev.type === 'checkout.session.async_payment_succeeded') { await applyPayment(m.kind, m.ref, m.user); await db.q(`UPDATE payments SET status='paid', method='stripe', updated=$1 WHERE user_id=$2 AND ref=$3 AND status IN ('pending','submitted')`, [Date.now(), m.user, m.ref]).catch(() => {}); }
  return { received: true };
});

/* teachers & schedule */
route('GET', '/api/leaderboard', async ({ me }) => {
  const rows = await db.q(`SELECT id, name, state, xpt FROM users WHERE active=1 AND role IN ('student','teacher') AND state IS NOT NULL`);
  const wk = (() => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
  const L = rows.map(r => { const s = safeJson(r.state) || {}; const first = String(r.name || '').split(/\s+/)[0].slice(0, 16); return { id: r.id, name: first + (r.id === me.id ? ' (you)' : ''), xp: +r.xpt || 0, wxp: s.wk >= wk ? Math.min(+s.wxp || 0, 7 * RW().cap) : 0, run: (s.st || {}).run || 0, me: r.id === me.id }; }).filter(x => x.xp > 0);
  const top = (k) => L.slice().sort((a, b) => b[k] - a[k]).slice(0, 20).map(({ id, ...x }) => x);
  return { week: top('wxp'), total: top('xp') };
}, 1);
route('GET', '/api/teachers', async () => {
  const t = await db.q(`SELECT id,name,bio,native,photo,langs,skills,price FROM users WHERE role IN ('teacher','admin','dev') AND active=1 ORDER BY name`);
  const rv = await db.q('SELECT teacher_id, AVG(rating) AS r, COUNT(*) AS c FROM reviews GROUP BY teacher_id');
  const R2 = Object.fromEntries(rv.map(x => [x.teacher_id, { r: Math.round(+x.r * 10) / 10, c: +x.c }]));
  const s = await db.q('SELECT teacher_id, COUNT(*) AS n FROM slots WHERE start > $1 GROUP BY teacher_id', [Date.now()]);
  const n = Object.fromEntries(s.map(x => [x.teacher_id, +x.n]));
  return { teachers: t.map(x => ({ ...x, price: x.price == null ? null : +x.price, open: n[x.id] || 0, rating: (R2[x.id] || {}).r || null, reviews: (R2[x.id] || {}).c || 0 })) };
});
route('GET', '/api/teachers/:id/reviews', async ({ params }) => ({ reviews: (await db.q('SELECT r.rating, r.comment, r.created, u.name FROM reviews r JOIN users u ON u.id=r.student_id WHERE r.teacher_id=$1 ORDER BY r.created DESC LIMIT 50', [params.id])).map(x => ({ ...x, created: +x.created })) }));
route('GET', '/api/slots', async ({ query }) => {
  const from = +query.from || Date.now() - 2 * 3600e3, to = +query.to || from + 14 * DAY;
  const p = [from, to]; let w = 'start BETWEEN $1 AND $2';
  if (query.teacher) { p.push(query.teacher); w += ' AND teacher_id=$3'; }
  const slots = await db.q(`SELECT s.*, u.name AS teacher FROM slots s JOIN users u ON u.id=s.teacher_id WHERE ${w} ORDER BY start`, p);
  const b = await db.q(`SELECT slot_id, COUNT(*) AS n FROM bookings WHERE status NOT IN ('rejected','cancelled') GROUP BY slot_id`);
  const n = Object.fromEntries(b.map(x => [x.slot_id, +x.n]));
  return { slots: slots.map(s => ({ ...s, start: +s.start, booked: n[s.id] || 0 })) };
});
const PLAT = ['jitsi', 'zoom', 'meet', 'teams', 'line', 'other'];
route('POST', '/api/slots', async ({ me, body }) => {
  if (!STAFF.includes(me.role)) throw [403, 'teachers_only'];
  const starts = (Array.isArray(body.starts) ? body.starts : [body.start]).map(Number).filter(Boolean).slice(0, 60), dur = Math.min(240, Math.max(15, +body.dur || 50)), rep = Math.min(12, Math.max(1, +body.repeat || 1));
  if (!starts.length || starts.some(s => s < Date.now() - 3600e3)) throw [400, 'bad_time'];
  const out = [];
  for (const start of starts) for (let i = 0; i < rep; i++) { const id = uid(); const meet = /^https:\/\//.test(clean(body.meet, 400)) ? clean(body.meet, 400) : null;
    await db.q('INSERT INTO slots (id,teacher_id,start,dur,price,title,level,capacity,created,meet) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [id, me.id, start + i * 7 * DAY, dur, Math.max(0, +body.price || 0), clean(body.title, 120), clean(body.level, 10), Math.min(30, Math.max(1, +body.capacity || 1)), Date.now(), meet]); out.push(id); }
  if (out.length) { const pl = PLAT.includes(body.platform) ? body.platform : 'jitsi'; for (const id of out) await db.q('UPDATE slots SET platform=$1, materials=$2, descr=$3 WHERE id=$4', [pl, clean(body.materials, 3000), clean(body.descr, 1000), id]); }
  return { ids: out };
}, 1);
route('PATCH', '/api/slots/:id', async ({ me, params, body }) => {
  const [s] = await db.q('SELECT * FROM slots WHERE id=$1', [params.id]); if (!s) throw [404, 'not_found'];
  if (s.teacher_id !== me.id && !ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const f = { title: body.title != null ? clean(body.title, 120) : s.title, level: body.level != null ? clean(body.level, 10) : s.level, price: body.price != null ? Math.max(0, +body.price) : +s.price, capacity: body.capacity != null ? Math.min(30, Math.max(1, +body.capacity)) : +s.capacity, start: body.start ? +body.start : +s.start, dur: body.dur ? Math.min(240, Math.max(15, +body.dur)) : +s.dur, meet: body.meet != null ? (/^https:\/\//.test(clean(body.meet, 400)) ? clean(body.meet, 400) : null) : s.meet };
  await db.q('UPDATE slots SET title=$1, level=$2, price=$3, capacity=$4, start=$5, dur=$6, meet=$7 WHERE id=$8', [f.title, f.level, f.price, f.capacity, f.start, f.dur, f.meet, s.id]);
  if (body.platform != null) await db.q('UPDATE slots SET platform=$1 WHERE id=$2', [PLAT.includes(body.platform) ? body.platform : 'jitsi', s.id]);
  if (body.materials != null) await db.q('UPDATE slots SET materials=$1 WHERE id=$2', [clean(body.materials, 3000), s.id]);
  if (body.descr != null) await db.q('UPDATE slots SET descr=$1 WHERE id=$2', [clean(body.descr, 1000), s.id]);
  const bk = await db.q(`SELECT student_id FROM bookings WHERE slot_id=$1 AND status NOT IN ('rejected','cancelled','done')`, [s.id]); for (const x of bk) await notify(x.student_id, '@cls_upd ' + (f.title || '') + ' ' + fmtD(f.start), '#classes');
  return { ok: true };
}, 1);
route('DELETE', '/api/slots/:id', async ({ me, params }) => {
  const [s] = await db.q('SELECT * FROM slots WHERE id=$1', [params.id]); if (!s) throw [404, 'not_found'];
  if (s.teacher_id !== me.id && !ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const bk = await db.q(`SELECT student_id FROM bookings WHERE slot_id=$1 AND status NOT IN ('done','rejected','cancelled')`, [s.id]); for (const x of bk) await notify(x.student_id, '@cls_cancel ' + (s.title || '') + ' ' + fmtD(s.start), '#classes');
  await db.q(`UPDATE bookings SET status='cancelled', updated=$1 WHERE slot_id=$2 AND status NOT IN ('done','rejected')`, [Date.now(), s.id]);
  await db.q('DELETE FROM slots WHERE id=$1', [s.id]); return { ok: true };
}, 1);

/* bookings: requested -> approved -> (paid) -> confirmed -> done */
const BQ = `SELECT b.*, (SELECT p.method FROM payments p WHERE p.kind='booking' AND p.ref=b.id ORDER BY p.created DESC LIMIT 1) AS pay_method, (SELECT p.txn FROM payments p WHERE p.kind='booking' AND p.ref=b.id ORDER BY p.created DESC LIMIT 1) AS pay_txn, (SELECT p.status FROM payments p WHERE p.kind='booking' AND p.ref=b.id ORDER BY p.created DESC LIMIT 1) AS pay_status, s.start, s.dur, s.price, s.title, s.level, s.meet AS slot_meet, t.meet AS teacher_meet, s.platform, s.materials, s.descr, st.name AS student, st.login AS student_login, t.name AS teacher, rv.rating AS my_rating FROM bookings b LEFT JOIN reviews rv ON rv.booking_id=b.id JOIN slots s ON s.id=b.slot_id JOIN users st ON st.id=b.student_id JOIN users t ON t.id=b.teacher_id`;
route('POST', '/api/bookings', async ({ me, body }) => {
  const [s] = await db.q('SELECT * FROM slots WHERE id=$1', [body.slot_id]); if (!s) throw [404, 'not_found'];
  if (+s.start + (+s.dur || 50) * 60e3 < Date.now()) throw [400, 'past'];
  if ((await db.q(`SELECT id FROM bookings WHERE slot_id=$1 AND student_id=$2 AND status NOT IN ('rejected','cancelled')`, [s.id, me.id])).length) throw [409, 'already'];
  const [{ n }] = await db.q(`SELECT COUNT(*) AS n FROM bookings WHERE slot_id=$1 AND status NOT IN ('rejected','cancelled')`, [s.id]);
  if (+n >= +s.capacity) throw [409, 'full'];
  const free = !(+s.price > 0), [tm] = await db.q('SELECT meet FROM users WHERE id=$1', [s.teacher_id]);
  const id = uid(); await db.q('INSERT INTO bookings (id,slot_id,student_id,teacher_id,status,note,room,created,updated) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)', [id, s.id, me.id, s.teacher_id, free ? 'confirmed' : 'approved', clean(body.note, 500), free ? (s.meet || (tm && tm.meet) || slotRoom(s.id)) : null, Date.now()]);
  await notify(s.teacher_id, '@new_req ' + me.name + ' — ' + (s.title || '') + ' ' + fmtD(s.start), '#teach');
  return { id };
}, 1);
route('GET', '/api/bookings', async ({ me, query }) => {
  let rows;
  if (query.all && ADMIN.includes(me.role)) rows = await db.q(BQ + ' ORDER BY s.start DESC');
  else rows = await db.q(BQ + ' WHERE b.student_id=$1 OR b.teacher_id=$1 ORDER BY s.start', [me.id]);
  return { bookings: rows.map(r => { const o = { ...r, start: +r.start, price: +r.price, my_rating: r.my_rating == null ? null : +r.my_rating, room: ['confirmed', 'done'].includes(r.status) ? r.room : null }; delete o.slot_meet; delete o.teacher_meet; return o; }) };
}, 1);
async function bookingFor(me, id) { const [b] = await db.q(BQ + ' WHERE b.id=$1', [id]); if (!b) throw [404, 'not_found']; if (b.student_id !== me.id && b.teacher_id !== me.id && !ADMIN.includes(me.role)) throw [403, 'forbidden']; return b; }
/* JaaS (8x8.vc Jitsi as a Service) */
const JAAS_APP = process.env.JAAS_APP_ID || 'vpaas-magic-cookie-4e534d89a6ba4f7db20eb127d4729b4f';
const JAAS_KID = process.env.JAAS_KID || '', JAAS_KEY = (process.env.JAAS_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const b64u = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function jaasJwt(me, mod) {
  if (!JAAS_KID || !JAAS_KEY) return null;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: 'RS256', kid: JAAS_KID, typ: 'JWT' }), body = b64u({ aud: 'jitsi', iss: 'chat', sub: JAAS_APP, room: '*', nbf: now - 30, exp: now + 4 * 3600, context: { user: { id: me.id, name: me.name || 'Manabi', email: '', avatar: '', moderator: mod ? 'true' : 'false' }, features: { livestreaming: 'false', recording: 'false', transcription: 'false', 'outbound-call': 'false' } } });
  try { const sig = crypto.createSign('RSA-SHA256').update(head + '.' + body).sign(JAAS_KEY).toString('base64url'); return head + '.' + body + '.' + sig; } catch (e) { console.error('jaas sign', e.message); return null; }
}
const slotRoom = id => `https://8x8.vc/${JAAS_APP}/Manabi-` + crypto.createHash('sha256').update('manabi-room:' + id).digest('hex').slice(0, 16);
function jaasRoom(url) { const m = /^https:\/\/(?:meet\.jit\.si|8x8\.vc\/vpaas-magic-cookie-[a-f0-9]+)\/([A-Za-z0-9_-]+)$/.exec(url || ''); return m ? m[1] : null; }
route('POST', '/api/slots/:id/live', async ({ me, params }) => {
  const [sl] = await db.q('SELECT s.*, u.meet AS teacher_meet FROM slots s JOIN users u ON u.id=s.teacher_id WHERE s.id=$1', [params.id]); if (!sl) throw [404, 'not_found'];
  if (sl.teacher_id !== me.id && !ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const now = Date.now(); if (now < +sl.start - 30 * 60e3 || now > +sl.start + (+sl.dur + 90) * 60e3) throw [400, 'not_now'];
  const bs = await db.q(`SELECT id, student_id, tjoined FROM bookings WHERE slot_id=$1 AND status='confirmed'`, [sl.id]);
  for (const b of bs) if (!b.tjoined) { await db.q('UPDATE bookings SET tjoined=$1 WHERE id=$2', [now, b.id]); await notify(b.student_id, '@live ' + (sl.title || ''), '#classes'); }
  const url = sl.meet || sl.teacher_meet || slotRoom(sl.id), rn = jaasRoom(url);
  if (rn) return { jaas: { domain: '8x8.vc', app: JAAS_APP, roomName: `${JAAS_APP}/${rn}`, jwt: jaasJwt(me, true) } };
  return { room: url };
}, 1);
route('POST', '/api/admin/jaas-test', async ({ me }) => { if (!STAFF.includes(me.role)) throw [403, 'forbidden']; const rn = 'Manabi-test-' + crypto.createHash('sha256').update('t' + me.id).digest('hex').slice(0, 10); return { jaas: { domain: '8x8.vc', app: JAAS_APP, roomName: `${JAAS_APP}/${rn}`, jwt: jaasJwt(me, true) } }; }, 1);
route('POST', '/api/bookings/:id/join', async ({ me, params }) => {
  const b = await bookingFor(me, params.id); const now = Date.now();
  if (b.status !== 'confirmed' && b.status !== 'done') throw [400, 'bad_state'];
  if (now < +b.start - 30 * 60e3 || now > +b.start + (+b.dur + 90) * 60e3) throw [400, 'not_now'];
  if (b.student_id === me.id && !b.attended) { await db.q('UPDATE bookings SET attended=$1 WHERE id=$2', [now, b.id]); await notify(b.teacher_id, '@joined ' + b.student, '#teach'); }
  if (b.teacher_id === me.id && !b.tjoined) { await db.q('UPDATE bookings SET tjoined=$1 WHERE id=$2', [now, b.id]); if (!b.attended) await notify(b.student_id, '@live ' + (b.title || ''), '#classes'); }
  const rn = jaasRoom(b.room) ? (b.slot_meet || b.teacher_meet ? jaasRoom(b.room) : jaasRoom(slotRoom(b.slot_id))) : null;
  if (rn) return { room: `https://8x8.vc/${JAAS_APP}/${rn}`, jaas: { domain: '8x8.vc', app: JAAS_APP, roomName: `${JAAS_APP}/${rn}`, jwt: jaasJwt(me, b.teacher_id === me.id) } };
  return { room: b.room };
}, 1);
route('GET', '/api/bookings/:id/messages', async ({ me, params }) => { await bookingFor(me, params.id); return { messages: (await db.q('SELECT m.id, m.body, m.created, m.user_id, u.name FROM messages m JOIN users u ON u.id=m.user_id WHERE m.booking_id=$1 ORDER BY m.created LIMIT 300', [params.id])).map(x => ({ ...x, created: +x.created })) }; }, 1);
route('POST', '/api/bookings/:id/messages', async ({ me, params, body, ip }) => {
  const b = await bookingFor(me, params.id); const t = clean(body.body, 2000); if (!t) throw [400, 'empty'];
  if (limited(ip, 'msg', 60, 10 * 60e3)) throw [429, 'slow_down'];
  await db.q('INSERT INTO messages (id,booking_id,user_id,body,created) VALUES ($1,$2,$3,$4,$5)', [uid(), b.id, me.id, t, Date.now()]);
  const other = me.id === b.student_id ? b.teacher_id : b.student_id; await notify(other, '@msg ' + me.name + ': ' + t.slice(0, 80), '#room-' + b.id);
  return { ok: true };
}, 1);
route('POST', '/api/bookings/:id/:act', async (ctx) => { const { me, params } = ctx;
  const [b] = await db.q(BQ + ' WHERE b.id=$1', [params.id]); if (!b) throw [404, 'not_found'];
  const isT = b.teacher_id === me.id || ADMIN.includes(me.role), isS = b.student_id === me.id, now = Date.now();
  const set = (st, extra = {}) => db.q('UPDATE bookings SET status=$1, room=COALESCE($2,room), updated=$3 WHERE id=$4', [st, extra.room || null, now, b.id]);
  const room = () => b.slot_meet || b.teacher_meet || slotRoom(b.slot_id);
  switch (params.act) {
    case 'approve':
      if (!isT) throw [403, 'forbidden'];
      if (b.status === 'requested') { await set(+b.price > 0 ? 'approved' : 'confirmed', +b.price > 0 ? {} : { room: room() }); if (!(+b.price > 0)) params.act = 'confirm'; break; }
      if (!['approved', 'payment_pending', 'paid'].includes(b.status)) throw [400, 'bad_state'];
      await set('confirmed', { room: room() }); await db.q(`UPDATE payments SET status='paid', updated=$1 WHERE kind='booking' AND ref=$2 AND status IN ('pending','submitted')`, [now, b.id]); params.act = 'confirm'; break;
    case 'reject': if (!isT || !['requested', 'approved', 'payment_pending', 'paid', 'confirmed'].includes(b.status)) throw [400, 'bad_state']; await set('rejected'); if (ctx.body.reason) await db.q('UPDATE bookings SET reason=$1 WHERE id=$2', [clean(ctx.body.reason, 300), b.id]); break;
    case 'note': if (!isT) throw [403, 'forbidden']; await db.q('UPDATE bookings SET tnote=$1, updated=$2 WHERE id=$3', [clean(ctx.body.tnote, 3000), now, b.id]); break;
    case 'review': {
      if (!isS || b.status !== 'done') throw [400, 'bad_state'];
      const rating = Math.min(5, Math.max(1, +ctx.body.rating || 5));
      await db.q('INSERT INTO reviews (id,booking_id,student_id,teacher_id,rating,comment,created) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (booking_id) DO UPDATE SET rating=$5, comment=$6', [uid(), b.id, me.id, b.teacher_id, rating, clean(ctx.body.comment, 500), now]);
      break;
    }
    case 'pay': {
      if (!isS || b.status !== 'approved') throw [400, 'bad_state'];
      if (STRIPE) return { url: await stripeCheckout({ name: 'Class: ' + (b.title || 'Japanese') + ' / ' + b.teacher, yen: +b.price, ref: b.id, user: me, kind: 'booking' }) };
      await set('payment_pending');
      let [pp] = await db.q(`SELECT id FROM payments WHERE kind='booking' AND ref=$1 AND status IN ('pending','submitted')`, [b.id]);
      if (!pp) { pp = { id: uid() }; await db.q('INSERT INTO payments (id,user_id,kind,ref,amount,status,created) VALUES ($1,$2,$3,$4,$5,$6,$7)', [pp.id, me.id, 'booking', b.id, +b.price, 'pending', now]); }
      return { manual: true, pid: pp.id, amount: +b.price, methods: (CFG.pay_methods || []).filter(m => m.on) };
    }
    case 'markpaid': if (!isT || !['approved', 'payment_pending'].includes(b.status)) throw [400, 'bad_state']; await set('paid'); await db.q(`UPDATE payments SET status='paid', updated=$1 WHERE kind='booking' AND ref=$2 AND status IN ('pending','submitted')`, [now, b.id]); break;
    case 'confirm': if (!isT || b.status !== 'paid') throw [400, 'bad_state']; await set('confirmed', { room: room() }); break;
    case 'done': if (!isT || b.status !== 'confirmed') throw [400, 'bad_state']; await set('done'); break;
    case 'cancel': if (!isS || !['requested', 'approved', 'payment_pending'].includes(b.status)) throw [400, 'bad_state']; await set('cancelled'); break;
    default: throw [404, 'bad_action'];
  }
  const MSG = { approve: '@approve', reject: '@reject', markpaid: '@markpaid', confirm: '@confirm', done: '@done', note: '@note' };
  if (MSG[params.act]) await notify(b.student_id, MSG[params.act] + ' ' + (b.title || '') + ' ' + fmtD(b.start), '#classes');
  if (params.act === 'cancel') await notify(b.teacher_id, '@cancel ' + b.student + ' — ' + (b.title || '') + ' ' + fmtD(b.start), '#teach');
  return { ok: true };
}, 1);

/* admin */
route('GET', '/api/admin/stats', async ({ me }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden']; const now = Date.now();
  const one = async (s, p = []) => +((await db.q(s, p))[0] || {}).n || 0;
  return {
    users: await one('SELECT COUNT(*) AS n FROM users'), students: await one(`SELECT COUNT(*) AS n FROM users WHERE role='student'`),
    teachers: await one(`SELECT COUNT(*) AS n FROM users WHERE role='teacher'`), pending_teachers: await one(`SELECT COUNT(*) AS n FROM users WHERE role='teacher_pending'`),
    trial: await one('SELECT COUNT(*) AS n FROM users WHERE trial_end>$1 AND (sub_until IS NULL OR sub_until<$1)', [now]),
    paid: await one('SELECT COUNT(*) AS n FROM users WHERE sub_until>$1', [now]), new7: await one('SELECT COUNT(*) AS n FROM users WHERE created>$1', [now - 7 * DAY]),
    bookings: await one('SELECT COUNT(*) AS n FROM bookings'), upcoming: await one(`SELECT COUNT(*) AS n FROM bookings b JOIN slots s ON s.id=b.slot_id WHERE s.start>$1 AND b.status='confirmed'`, [now]),
    pending_payments: await one(`SELECT COUNT(*) AS n FROM payments WHERE status='submitted'`),
    active1: await one('SELECT COUNT(*) AS n FROM users WHERE last_seen>$1', [now - DAY]), active7: await one('SELECT COUNT(*) AS n FROM users WHERE last_seen>$1', [now - 7 * DAY]),
    new1: await one('SELECT COUNT(*) AS n FROM users WHERE created>$1', [now - DAY]), orgs: await one('SELECT COUNT(*) AS n FROM orgs WHERE until>$1', [now]),
    open_tickets: await one(`SELECT COUNT(*) AS n FROM reports WHERE status IS NULL OR status IN ('open','progress')`),
    rev_month: await one(`SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE status='paid' AND kind<>'reward' AND created>$1`, [new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()]),
    rev_total: await one(`SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE status='paid' AND kind<>'reward'`),
    days: await (async () => { const out = []; for (let i = 13; i >= 0; i--) { const a = new Date(); a.setHours(0, 0, 0, 0); const st = a.getTime() - i * DAY; out.push({ d: st, su: await one('SELECT COUNT(*) AS n FROM users WHERE created>=$1 AND created<$2', [st, st + DAY]), rev: await one(`SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE status='paid' AND kind<>'reward' AND created>=$1 AND created<$2`, [st, st + DAY]), act: await one('SELECT COUNT(*) AS n FROM users WHERE last_seen>=$1 AND last_seen<$2', [st, st + DAY]) }); } return out; })(),
    langs: (await db.q(`SELECT COALESCE(native,'?') AS l, COUNT(*) AS n FROM users GROUP BY native ORDER BY n DESC LIMIT 8`)).map(r => ({ l: r.l, n: +r.n })),
    plans: (await db.q(`SELECT COALESCE(plan,'free') AS p, COUNT(*) AS n FROM users WHERE sub_until>$1 GROUP BY plan`, [now])).map(r => ({ p: r.p, n: +r.n }))
  };
}, 1);
route('GET', '/api/admin/users', async ({ me, query }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const q = '%' + clean(query.q, 60).toLowerCase() + '%';
  const rows = await db.q('SELECT * FROM users WHERE LOWER(login) LIKE $1 OR LOWER(name) LIKE $1 ORDER BY created DESC LIMIT 300', [q]);
  const pays = await db.q(`SELECT user_id, ref, amount, created FROM payments WHERE status IN ('pending','submitted') AND kind='plan' ORDER BY created DESC`);
  return { users: rows.map(u => ({ ...pub(u), state: undefined, created: +u.created, last_seen: +u.last_seen, active: +u.active, pending: pays.filter(p => p.user_id === u.id).map(p => ({ plan: p.ref, yen: +p.amount, at: +p.created })) })) };
}, 1);
route('PATCH', '/api/admin/users/:id', async ({ me, params, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const [u] = await db.q('SELECT * FROM users WHERE id=$1', [params.id]); if (!u) throw [404, 'not_found'];
  if (body.role) { const ok = ['student', 'teacher', 'teacher_pending', 'admin'].concat(me.role === 'dev' ? ['dev'] : []); if (!ok.includes(body.role)) throw [400, 'bad_role']; if (u.role === 'dev' && me.role !== 'dev') throw [403, 'forbidden']; await db.q('UPDATE users SET role=$1 WHERE id=$2', [body.role, u.id]); }
  if (body.grant_plan) { const p = PLANS_().find(x => x.id === body.grant_plan); if (!p) throw [400, 'bad_plan']; await applyPayment('plan', p.id, u.id); await db.q(`UPDATE payments SET status='paid' WHERE user_id=$1 AND status IN ('pending','submitted') AND ref=$2`, [u.id, p.id]); }
  if (body.sub_until != null) await db.q('UPDATE users SET sub_until=$1 WHERE id=$2', [+body.sub_until, u.id]);
  if (body.trial_days != null) await db.q('UPDATE users SET trial_end=$1 WHERE id=$2', [Date.now() + +body.trial_days * DAY, u.id]);
  if (body.active != null) await db.q('UPDATE users SET active=$1 WHERE id=$2', [body.active ? 1 : 0, u.id]);
  if (body.password) { if (String(body.password).length < 8) throw [400, 'short_password']; await db.q('UPDATE users SET pass=$1, tv=COALESCE(tv,0)+1 WHERE id=$2', [hashPw(String(body.password)), u.id]); }
  await audit(me.login, 'user_update', u.login, { ...body, password: body.password ? '***' : undefined });
  const [x] = await db.q('SELECT * FROM users WHERE id=$1', [u.id]); return { user: pub(x) };
}, 1);
route('POST', '/api/admin/users', async ({ me, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const login = clean(body.login, 120).toLowerCase(), pw = String(body.password || '');
  if (!login || pw.length < 8) throw [400, 'bad_input'];
  if ((await db.q('SELECT id FROM users WHERE login=$1', [login])).length) throw [409, 'exists'];
  const role = ['student', 'teacher', 'admin'].includes(body.role) ? body.role : 'student';
  const id = uid(); await db.q('INSERT INTO users (id,login,email,name,pass,role,trial_end,sub_until,plan,created) VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8,$9)', [id, login, login.includes('@') ? login : '', clean(body.name, 80) || login, hashPw(pw), role, Date.now() + TRIAL_DAYS * DAY, 'free', Date.now()]);
  return { id };
}, 1);

/* ---------------- organisations: group / school seat packages ---------------- */
const ORGP = () => ({ seat: +((CFG.org || {}).seat_yen || 1480), min: +((CFG.org || {}).min || 5), tiers: (CFG.org || {}).tiers || [[10, 0.15], [30, 0.25], [50, 0.35], [100, 0.45]], months: (CFG.org || {}).months || [[1, 0], [3, 0.05], [6, 0.1], [12, 0.2]] });
const tierDisc = n => ORGP().tiers.reduce((d, t) => n >= t[0] ? t[1] : d, 0);
const monDisc = m => (ORGP().months.find(x => +x[0] === +m) || [m, 0])[1];
const orgQuote = (seats, months) => { const P = ORGP(); seats = Math.max(P.min, Math.min(2000, Math.round(+seats) || 0)); months = ORGP().months.some(x => +x[0] === +months) ? +months : 1; const full = seats * P.seat * months, td = tierDisc(seats), md = monDisc(months); const total = Math.round(full * (1 - td) * (1 - md) / 10) * 10; return { seats, months, seat_yen: P.seat, full, tier_disc: td, month_disc: md, total, per_seat_month: Math.round(total / seats / months) }; };
async function orgSync(oid) { const [o] = await db.q('SELECT * FROM orgs WHERE id=$1', [oid]); if (!o) return; await db.q(`UPDATE users SET sub_until=$1, plan='org' WHERE (org_id=$2 OR id=$3) AND (plan='org' OR plan IS NULL OR plan IN ('free','') OR COALESCE(sub_until,0)<$1)`, [+o.until, oid, o.owner_id]); }
async function myOrg(me) { const [o] = await db.q('SELECT * FROM orgs WHERE owner_id=$1', [me.id]); return o; }
route('GET', '/api/org/pricing', async () => ({ ...ORGP(), sample: [10, 30, 50, 100].map(n => orgQuote(n, 12)) }));
route('POST', '/api/org/quote', async ({ body }) => orgQuote(body.seats, body.months));
route('POST', '/api/org', async ({ me, body }) => {
  if (await myOrg(me)) throw [409, 'exists']; const name = clean(body.name, 80); if (!name) throw [400, 'name'];
  const id = uid(), code = crypto.randomBytes(5).toString('hex').toUpperCase();
  await db.q('INSERT INTO orgs (id,name,owner_id,seats,until,code,created) VALUES ($1,$2,$3,0,0,$4,$5)', [id, name, me.id, code, Date.now()]); await audit(me.login, 'org_create', id, { name });
  return { id, code };
}, 1);
route('GET', '/api/org', async ({ me }) => {
  const o = await myOrg(me);
  if (!o) { if (me.org_id) { const [m] = await db.q('SELECT name, until FROM orgs WHERE id=$1', [me.org_id]); return { member: m ? { name: m.name, until: +m.until } : null }; } return { org: null }; }
  const mem = await db.q('SELECT id, name, login, last_seen, xpt, state FROM users WHERE org_id=$1 ORDER BY name', [o.id]);
  return { org: { ...o, seats: +o.seats, until: +o.until, created: +o.created }, members: mem.map(u => { const s = safeJson(u.state) || {}; return { id: u.id, name: u.name, login: u.login, last_seen: +u.last_seen || 0, xp: +u.xpt || 0, streak: (s.st || {}).run || 0, quiz: (s.st || {}).quiz || 0, ok: (s.st || {}).ok || 0, life: Object.keys(s.life || {}).length, mock: (s.mock || []).slice(-1)[0] || null }; }) };
}, 1);
route('POST', '/api/org/buy', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [404, 'no_org'];
  let ref, amount, label;
  if (body.mode === 'add') { const add = Math.max(1, Math.min(1000, Math.round(+body.add) || 0)); const left = Math.max(0, +o.until - Date.now()); if (left < DAY) throw [400, 'expired']; const P = ORGP();
    amount = Math.round(add * P.seat * (left / (30 * DAY)) * (1 - tierDisc(+o.seats + add)) / 10) * 10; ref = `${o.id}|add|${add}`; label = `+${add} seats`; }
  else { const q = orgQuote(body.seats, body.months); amount = q.total; ref = `${o.id}|renew|${q.seats}|${q.months}`; label = `${q.seats} seats × ${q.months} months`; }
  const id = uid(); await db.q('INSERT INTO payments (id,user_id,kind,ref,amount,status,created) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, me.id, 'org', ref, amount, 'pending', Date.now()]);
  if (STRIPE) return { url: await stripeCheckout({ name: 'Manabi ' + o.name + ' — ' + label, yen: amount, ref, user: me, kind: 'org' }) };
  const admins = await db.q(`SELECT id FROM users WHERE role IN ('admin','dev') AND active=1`); for (const a of admins) await notify(a.id, '@pay_sent ' + o.name + ' · ' + label + ' · ¥' + amount, '#admin');
  return { pid: id, amount, label, methods: (CFG.pay_methods || []).filter(m => m.on) };
}, 1);
route('POST', '/api/org/seats', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [404, 'no_org']; const n = Math.max(1, Math.round(+body.seats) || 0);
  if (n > +o.seats) throw [400, 'buy_more']; const [{ c }] = await db.q('SELECT COUNT(*) AS c FROM users WHERE org_id=$1', [o.id]); if (+c > n) throw [400, 'remove_members_first'];
  await db.q('UPDATE orgs SET seats=$1 WHERE id=$2', [n, o.id]); return { ok: true };
}, 1);
route('POST', '/api/org/join', async ({ me, body }) => {
  const code = clean(body.code, 20).toUpperCase(); const [o] = await db.q('SELECT * FROM orgs WHERE code=$1', [code]); if (!o) throw [404, 'bad_code'];
  if (+o.until < Date.now()) throw [400, 'org_expired']; const [{ c }] = await db.q('SELECT COUNT(*) AS c FROM users WHERE org_id=$1', [o.id]); if (+c >= +o.seats && me.org_id !== o.id) throw [400, 'org_full'];
  await db.q(`UPDATE users SET org_id=$1, sub_until=GREATEST(COALESCE(sub_until,0),$2), plan='org' WHERE id=$3`.replace('GREATEST(COALESCE(sub_until,0),$2)', db.kind === 'pg' ? 'GREATEST(COALESCE(sub_until,0),$2)' : 'MAX(COALESCE(sub_until,0),$2)'), [o.id, +o.until, me.id]);
  await notify(o.owner_id, '@org_join ' + me.name, '#org'); const [u] = await db.q('SELECT * FROM users WHERE id=$1', [me.id]); return { user: pub(u), org: o.name };
}, 1);
route('POST', '/api/org/remove', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [404, 'no_org'];
  await db.q(`UPDATE users SET org_id=NULL, sub_until=CASE WHEN plan='org' THEN $1 ELSE sub_until END, plan=CASE WHEN plan='org' THEN 'free' ELSE plan END WHERE id=$2 AND org_id=$3`, [Date.now(), clean(body.user_id, 40), o.id]);
  await audit(me.login, 'org_remove', body.user_id, {}); return { ok: true };
}, 1);
/* ---- company workspace: member IDs created by the company, meetings with video + notifications, dashboards ---- */
async function orgOf(me) { const own = await myOrg(me); if (own) return { o: own, owner: true }; if (!me.org_id) return {}; const [o] = await db.q('SELECT * FROM orgs WHERE id=$1', [me.org_id]); return o ? { o, owner: false } : {}; }
route('POST', '/api/org/members', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [404, 'no_org']; if (+o.until < Date.now()) throw [400, 'org_expired'];
  const [{ c }] = await db.q('SELECT COUNT(*) AS c FROM users WHERE org_id=$1', [o.id]); if (+c >= +o.seats) throw [400, 'org_full'];
  const id0 = clean(body.login, 40).toLowerCase().replace(/[^a-z0-9._@-]/g, ''); const pw = String(body.password || '');
  if (id0.length < 3 || pw.length < 8) throw [400, 'bad_input'];
  const login = id0.includes('@') ? id0 : o.code.toLowerCase().slice(0, 6) + '.' + id0;
  if ((await db.q('SELECT id FROM users WHERE login=$1', [login])).length) throw [409, 'exists'];
  const id = uid(); await db.q('INSERT INTO users (id,login,email,name,pass,role,trial_end,sub_until,plan,created,org_id,agreed_at,terms_ver) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [id, login, login.includes('@') ? login : '', clean(body.name, 80) || id0, hashPw(pw), 'student', Date.now(), +o.until, 'org', Date.now(), o.id, null, null]);
  await audit(me.login, 'org_member_create', login, {}); return { id, login };
}, 1);
route('POST', '/api/org/members/:id/password', async ({ me, params, body }) => {
  const o = await myOrg(me); if (!o) throw [404, 'no_org']; const pw = String(body.password || ''); if (pw.length < 8) throw [400, 'short_password'];
  const r = await db.q('SELECT id FROM users WHERE id=$1 AND org_id=$2', [params.id, o.id]); if (!r.length) throw [404, 'not_found'];
  await db.q('UPDATE users SET pass=$1, tv=COALESCE(tv,0)+1 WHERE id=$2', [hashPw(pw), params.id]); await audit(me.login, 'org_member_pw', params.id, {}); return { ok: true };
}, 1);
const meetRoom = id => 'Manabi-meet-' + crypto.createHash('sha256').update('manabi-meet:' + id).digest('hex').slice(0, 16);
async function orgPeople(oid) { const [o] = await db.q('SELECT owner_id FROM orgs WHERE id=$1', [oid]); const m = await db.q('SELECT id, email, name FROM users WHERE org_id=$1 AND active=1', [oid]); return o ? m.concat((await db.q('SELECT id, email, name FROM users WHERE id=$1', [o.owner_id]))).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i) : m; }
async function meetNotify(mt, text) { for (const u of await orgPeople(mt.org_id)) { await notify(u.id, text, '#meet-' + mt.id); if (u.email && /@/.test(u.email)) await sendMail(u.email, 'Manabi — ' + mt.title, `${text}\n${new Date(+mt.start).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })} (JST)\n${APP_URL}#meet-${mt.id}`); } }
route('GET', '/api/org/meetings', async ({ me }) => {
  const { o, owner } = await orgOf(me); if (!o) return { meetings: [] };
  const rows = await db.q('SELECT * FROM org_meets WHERE org_id=$1 AND start>$2 ORDER BY start LIMIT 50', [o.id, Date.now() - 7 * DAY]);
  const js = rows.length ? await db.q(`SELECT meet_id, COUNT(*) AS n FROM meet_joins WHERE meet_id IN (${rows.map((_, i) => '$' + (i + 1)).join(',')}) GROUP BY meet_id`, rows.map(r => r.id)) : [];
  return { owner, org: o.name, meetings: rows.map(r => ({ id: r.id, title: r.title, start: +r.start, dur: +r.dur, joined: +((js.find(j => j.meet_id === r.id) || {}).n || 0) })) };
}, 1);
route('POST', '/api/org/meetings', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [403, 'org_owner_only'];
  const start = +body.start, dur = Math.max(10, Math.min(480, Math.round(+body.dur) || 60)), title = clean(body.title, 100) || 'Meeting';
  if (!start || start < Date.now() - 3600e3) throw [400, 'past'];
  const mt = { id: uid(), org_id: o.id, title, start, dur };
  await db.q('INSERT INTO org_meets (id,org_id,title,start,dur,by_id,reminded,created) VALUES ($1,$2,$3,$4,$5,$6,0,$7)', [mt.id, o.id, title, start, dur, me.id, Date.now()]);
  await meetNotify(mt, '@meet ' + title); await audit(me.login, 'meet_create', mt.id, { title }); return { id: mt.id };
}, 1);
route('DELETE', '/api/org/meetings/:id', async ({ me, params }) => { const o = await myOrg(me); if (!o) throw [403, 'org_owner_only']; const [mt] = await db.q('SELECT * FROM org_meets WHERE id=$1 AND org_id=$2', [params.id, o.id]); if (!mt) throw [404, 'not_found']; await db.q('DELETE FROM org_meets WHERE id=$1', [mt.id]); await meetNotify(mt, '@meet_cancel ' + mt.title); return { ok: true }; }, 1);
route('POST', '/api/org/meetings/:id/join', async ({ me, params }) => {
  const { o, owner } = await orgOf(me); if (!o) throw [403, 'forbidden'];
  const [mt] = await db.q('SELECT * FROM org_meets WHERE id=$1 AND org_id=$2', [params.id, o.id]); if (!mt) throw [404, 'not_found'];
  if (Date.now() < +mt.start - 15 * 60e3) throw [400, 'too_early']; if (Date.now() > +mt.start + (+mt.dur + 60) * 60e3) throw [400, 'ended'];
  await db.q('INSERT INTO meet_joins (meet_id,user_id,at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [mt.id, me.id, Date.now()]).catch(() => {});
  const rn = meetRoom(mt.id); return { title: mt.title, jaas: { domain: '8x8.vc', app: JAAS_APP, roomName: `${JAAS_APP}/${rn}`, jwt: jaasJwt(me, owner) } };
}, 1);
setInterval(async () => { try { const now = Date.now(); const due = await db.q('SELECT * FROM org_meets WHERE reminded=0 AND start<=$1 AND start>$2', [now + 10 * 60e3, now - 30 * 60e3]); for (const mt of due) { await db.q('UPDATE org_meets SET reminded=1 WHERE id=$1', [mt.id]); await meetNotify(mt, '@meet_now ' + mt.title); } } catch (_) {} }, 60e3);
route('GET', '/api/org/tasks', async ({ me }) => {
  const { o, owner } = await orgOf(me); if (!o) return { tasks: [] };
  const tasks = (await db.q('SELECT * FROM org_tasks WHERE org_id=$1 ORDER BY created DESC LIMIT 100', [o.id])).map(t => ({ id: t.id, ch: t.ch_id, title: t.title, due: +t.due || 0 }));
  if (!owner) { const s = safeJson(me.state) || {}; return { owner, tasks: tasks.map(t => ({ ...t, done: !!(s.life || {})[t.ch] })) }; }
  const mem = await db.q('SELECT id, name, state FROM users WHERE org_id=$1', [o.id]); const L = mem.map(u => ({ id: u.id, name: u.name, life: (safeJson(u.state) || {}).life || {} }));
  return { owner, members: L.length, tasks: tasks.map(t => ({ ...t, done: L.filter(u => u.life[t.ch]).length, who: L.map(u => [u.name, !!u.life[t.ch]]) })) };
}, 1);
route('POST', '/api/org/tasks', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [403, 'org_owner_only']; const ch = clean(body.ch, 40); if (!ch) throw [400, 'bad_input'];
  const id = uid(); await db.q('INSERT INTO org_tasks (id,org_id,ch_id,title,due,created) VALUES ($1,$2,$3,$4,$5,$6)', [id, o.id, ch, clean(body.title, 120), +body.due || 0, Date.now()]);
  for (const u of await orgPeople(o.id)) if (u.id !== me.id) await notify(u.id, '📋 ' + o.name + ': ' + clean(body.title, 120), '#life-' + ch);
  return { id };
}, 1);
route('DELETE', '/api/org/tasks/:id', async ({ me, params }) => { const o = await myOrg(me); if (!o) throw [403, 'org_owner_only']; await db.q('DELETE FROM org_tasks WHERE id=$1 AND org_id=$2', [params.id, o.id]); return { ok: true }; }, 1);
route('POST', '/api/org/announce', async ({ me, body }) => {
  const o = await myOrg(me); if (!o) throw [403, 'org_owner_only']; const txt = clean(body.text, 300); if (!txt) throw [400, 'empty'];
  const mt = { id: 'ann', org_id: o.id, title: o.name, start: Date.now() }; for (const u of await orgPeople(o.id)) { await notify(u.id, '📢 ' + o.name + ': ' + txt, '#org'); if (u.email && /@/.test(u.email)) await sendMail(u.email, 'Manabi — ' + o.name, txt); }
  await audit(me.login, 'org_announce', o.id, { len: txt.length }); return { ok: true };
}, 1);
route('GET', '/api/admin/orgs', async ({ me }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const os = await db.q('SELECT o.*, u.name AS owner_name, u.login AS owner_login FROM orgs o LEFT JOIN users u ON u.id=o.owner_id ORDER BY o.created DESC LIMIT 500');
  const out = [];
  for (const o of os) { const [{ n }] = await db.q('SELECT COUNT(*) AS n FROM users WHERE org_id=$1', [o.id]); const [{ a }] = await db.q('SELECT COUNT(*) AS a FROM users WHERE org_id=$1 AND last_seen>$2', [o.id, Date.now() - 7 * DAY]); const [{ m }] = await db.q('SELECT COUNT(*) AS m FROM org_meets WHERE org_id=$1', [o.id]);
    out.push({ id: o.id, name: o.name, owner: o.owner_name, owner_login: o.owner_login, seats: +o.seats, used: +n, active7: +a, meetings: +m, until: +o.until }); }
  return { orgs: out };
}, 1);
/* ---------------- support reports (user -> admin) ---------------- */
const TG = () => ({ token: process.env.TELEGRAM_BOT_TOKEN || (CFG.alert || {}).tg_token || '', chat: process.env.TELEGRAM_CHAT_ID || (CFG.alert || {}).tg_chat || '' });
async function alertOwner(text) { const t = TG(); if (!t.token || !t.chat) return; try { await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: t.chat, text: text.slice(0, 3800), disable_web_page_preview: true }) }); } catch (e) { console.error('tg', e.message); } }
const RCAT = ['bug', 'pay', 'login', 'content', 'class', 'other', 'auto'];
route('POST', '/api/reports', async ({ me, body, ip }) => {
  if (limited(ip, 'report', 20, 3600e3)) throw [429, 'too_many'];
  const cat = RCAT.includes(body.cat) ? body.cat : 'other';
  if (cat === 'auto') { const [{ n }] = await db.q(`SELECT COUNT(*) AS n FROM reports WHERE cat='auto' AND subject=$1 AND created>$2`, [clean(body.subject, 120), Date.now() - DAY]); if (+n > 0) return { ok: true, dup: true }; }
  const imgs = (Array.isArray(body.imgs) ? body.imgs : []).slice(0, 3).filter(x => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 400000);
  const id = uid();
  await db.q('INSERT INTO reports (id,user_id,cat,subject,body,imgs,page,ua,ver,status,created) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [id, me.id, cat, clean(body.subject, 120), clean(body.body, 4000), JSON.stringify(imgs), clean(body.page, 80), clean(body.ua, 200), clean(body.ver, 10), 'open', Date.now()]);
  if (cat !== 'auto') { const admins = await db.q(`SELECT id FROM users WHERE role IN ('admin','dev') AND active=1`); for (const a of admins) await notify(a.id, '@report ' + me.name + ' — ' + clean(body.subject, 80), '#admin'); }
  await alertOwner(`🛟 ${cat === 'auto' ? 'AUTO ERROR' : 'New report'} [${cat}]\n👤 ${me.name} (${me.login})\n📝 ${clean(body.subject, 120)}\n${clean(body.body, 800)}\n📷 ${imgs.length} image(s) · ${clean(body.page, 80)}`);
  return { ok: true, id };
}, 1);
route('GET', '/api/reports/mine', async ({ me }) => ({ reports: (await db.q(`SELECT id, cat, subject, status, reply, created, updated FROM reports WHERE user_id=$1 AND cat<>'auto' ORDER BY created DESC LIMIT 20`, [me.id])).map(r => ({ ...r, created: +r.created })) }), 1);
route('GET', '/api/admin/reports', async ({ me, query }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const st = ['open', 'progress', 'resolved'].includes(query.status) ? query.status : 'open';
  const rows = await db.q(`SELECT r.*, u.name, u.login FROM reports r LEFT JOIN users u ON u.id=r.user_id WHERE (r.status=$1 OR ($1='resolved' AND r.status='closed')) ORDER BY COALESCE(r.updated, r.created) DESC LIMIT 100`, [st]);
  const [{ n }] = await db.q(`SELECT COUNT(*) AS n FROM reports WHERE status='open'`);
  return { open: +n, reports: rows.map(r => ({ ...r, imgs: safeJson(r.imgs) || [], created: +r.created })) };
}, 1);
route('POST', '/api/admin/reports/:id/:act', async ({ me, params, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden'];
  const [r] = await db.q('SELECT * FROM reports WHERE id=$1', [params.id]); if (!r) throw [404, 'not_found'];
  if (params.act === 'reply') { await db.q('UPDATE reports SET reply=$1, status=$2, updated=$3 WHERE id=$4', [clean(body.reply, 2000), body.close ? 'closed' : 'open', Date.now(), r.id]); if (r.user_id) await notify(r.user_id, '@report_reply ' + clean(body.reply, 120), '#profile'); }
  else if (params.act === 'close') await db.q(`UPDATE reports SET status='closed', updated=$1 WHERE id=$2`, [Date.now(), r.id]);
  else if (params.act === 'reopen') await db.q(`UPDATE reports SET status='open', updated=$1 WHERE id=$2`, [Date.now(), r.id]);
  else throw [404, 'bad_action'];
  return { ok: true };
}, 1);
/* ticket threads (chat between user and support) */
const cleanImgs = a => (Array.isArray(a) ? a : []).slice(0, 3).filter(x => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 400000);
async function ticketFor(me, id) { const [r] = await db.q('SELECT * FROM reports WHERE id=$1', [id]); if (!r) throw [404, 'not_found']; if (r.user_id !== me.id && !ADMIN.includes(me.role)) throw [403, 'forbidden']; return r; }
route('GET', '/api/tickets/:id', async ({ me, params }) => {
  const r = await ticketFor(me, params.id);
  const msgs = await db.q('SELECT m.id, m.admin, m.body, m.imgs, m.created, u.name FROM ticket_msgs m LEFT JOIN users u ON u.id=m.user_id WHERE m.report_id=$1 ORDER BY m.created', [r.id]);
  return { ticket: { id: r.id, cat: r.cat, subject: r.subject, body: r.body, imgs: safeJson(r.imgs) || [], status: r.status, created: +r.created, updated: +r.updated || null, page: r.page }, msgs: msgs.map(m => ({ ...m, admin: +m.admin, imgs: safeJson(m.imgs) || [], created: +m.created })) };
}, 1);
route('POST', '/api/tickets/:id/msg', async ({ me, params, body, ip }) => {
  const r = await ticketFor(me, params.id); if (limited(ip, 'tmsg', 40, 3600e3)) throw [429, 'too_many'];
  const t = clean(body.body, 3000), imgs = cleanImgs(body.imgs); if (!t && !imgs.length) throw [400, 'empty'];
  const isAdm = ADMIN.includes(me.role) && r.user_id !== me.id;
  await db.q('INSERT INTO ticket_msgs (id,report_id,user_id,admin,body,imgs,created) VALUES ($1,$2,$3,$4,$5,$6,$7)', [uid(), r.id, me.id, isAdm ? 1 : 0, t, JSON.stringify(imgs), Date.now()]);
  const st = isAdm ? (['open', 'progress', 'resolved'].includes(body.status) ? body.status : 'progress') : (r.status === 'resolved' || r.status === 'closed' ? 'open' : r.status);
  await db.q('UPDATE reports SET status=$1, updated=$2, reply=CASE WHEN $3=1 THEN $4 ELSE reply END WHERE id=$5', [st, Date.now(), isAdm ? 1 : 0, t, r.id]);
  const tn = 'T-' + r.id.slice(0, 6).toUpperCase();
  if (isAdm) await notify(r.user_id, (st === 'resolved' ? '@ticket_ok ' : '@report_reply ') + tn + ' ' + t.slice(0, 80), '#ticket-' + r.id);
  else { const admins = await db.q(`SELECT id FROM users WHERE role IN ('admin','dev') AND active=1`); for (const a of admins) await notify(a.id, '@report ' + me.name + ' · ' + tn + ' ' + t.slice(0, 60), '#ticket-' + r.id); await alertOwner(`💬 ${tn} ${me.name}: ${t.slice(0, 500)}${imgs.length ? ' 📷' + imgs.length : ''}`); }
  return { ok: true, status: st };
}, 1);
route('POST', '/api/tickets/:id/status', async ({ me, params, body }) => {
  if (!ADMIN.includes(me.role)) throw [403, 'forbidden']; const r = await ticketFor(me, params.id);
  const st = ['open', 'progress', 'resolved'].includes(body.status) ? body.status : 'open';
  await db.q('UPDATE reports SET status=$1, updated=$2 WHERE id=$3', [st, Date.now(), r.id]);
  if (st !== r.status && r.user_id) await notify(r.user_id, (st === 'resolved' ? '@ticket_ok ' : '@ticket_st ') + 'T-' + r.id.slice(0, 6).toUpperCase(), '#ticket-' + r.id);
  return { ok: true };
}, 1);
/* ---------------- rewards: XP -> points -> free premium days ---------------- */
const lvOf = xp => Math.floor(Math.sqrt((+xp || 0) / 120)) + 1;
const jstDay = (d = Date.now()) => new Date(d + 9 * 3600e3).toISOString().slice(0, 10);
const RW = () => ({ cap: CFG.xp_daily_cap == null ? 1500 : +CFG.xp_daily_cap, opts: Array.isArray(CFG.reward_opts) ? CFG.reward_opts : [{ days: 1, pts: 1000 }, { days: 3, pts: 2700 }, { days: 7, pts: 6000 }], maxDays: CFG.reward_max_days == null ? 10 : +CFG.reward_max_days, refPts: CFG.ref_pts == null ? 1000 : +CFG.ref_pts, on: CFG.rewards_on !== false });
const discount = lv => lv >= 12 ? 0.6 : lv >= 8 ? 0.8 : lv >= 5 ? 0.9 : 1;
async function creditXP(me, oldS, newS) {
  const d = Math.max(0, Math.round((+newS.xp || 0) - (+oldS.xp || 0))); if (!d) return;
  const day = jstDay(); const used = me.pday === day ? +me.pday_xp || 0 : 0; const add = Math.max(0, Math.min(d, RW().cap - used)); if (!add) return;
  await db.q('UPDATE users SET xpt=COALESCE(xpt,0)+$1, pts=COALESCE(pts,0)+$1, pday=$2, pday_xp=$3 WHERE id=$4', [add, day, used + add, me.id]);
  const [u] = await db.q('SELECT xpt, ref_by, ref_paid FROM users WHERE id=$1', [me.id]);
  if (u && u.ref_by && !+u.ref_paid && +u.xpt >= 300) { await db.q('UPDATE users SET ref_paid=1, pts=COALESCE(pts,0)+$1 WHERE id=$2', [RW().refPts, me.id]); await db.q('UPDATE users SET pts=COALESCE(pts,0)+$1 WHERE id=$2', [RW().refPts, u.ref_by]); await notify(u.ref_by, '@ref_ok +' + RW().refPts, '#rewards'); }
}
route('GET', '/api/rewards', async ({ me }) => {
  const lv = lvOf(me.xpt), R = RW();
  const [{ n }] = await db.q(`SELECT COUNT(*) AS n FROM users WHERE ref_by=$1`, [me.id]);
  const used = await db.q(`SELECT COALESCE(SUM(amount),0) AS d FROM payments WHERE user_id=$1 AND kind='reward' AND created>$2`, [me.id, Date.now() - 30 * DAY]);
  return { on: R.on, pts: +me.pts || 0, xpt: +me.xpt || 0, level: lv, disc: discount(lv), today_xp: me.pday === jstDay() ? +me.pday_xp || 0 : 0, cap: R.cap, opts: R.opts.map(o => ({ days: +o.days, pts: Math.round(+o.pts * discount(lv)) })), max_days: R.maxDays, used_days: +used[0].d || 0,
    bonus_done: me.bday === jstDay(), bstreak: +me.bstreak || 0, ref_code: String(me.id).slice(0, 8), ref_count: +n, ref_pts: R.refPts, ai_bonus: aiBonus(lv) };
}, 1);
route('POST', '/api/rewards/bonus', async ({ me }) => {
  if (!RW().on) throw [403, 'off']; const day = jstDay(); if (me.bday === day) throw [409, 'already'];
  const st = me.bday === jstDay(Date.now() - DAY) ? (+me.bstreak || 0) + 1 : 1;
  const got = 50 + Math.min(st, 7) * 10 + (st % 7 === 0 ? 300 : 0);
  await db.q('UPDATE users SET bday=$1, bstreak=$2, pts=COALESCE(pts,0)+$3 WHERE id=$4', [day, st, got, me.id]);
  return { got, streak: st };
}, 1);
route('POST', '/api/rewards/redeem', async ({ me, body }) => {
  const R = RW(); if (!R.on) throw [403, 'off']; const lv = lvOf(me.xpt);
  const o = R.opts.find(x => +x.days === +body.days); if (!o) throw [400, 'bad_option'];
  const cost = Math.round(+o.pts * discount(lv)); if ((+me.pts || 0) < cost) throw [400, 'not_enough'];
  const [{ d }] = await db.q(`SELECT COALESCE(SUM(amount),0) AS d FROM payments WHERE user_id=$1 AND kind='reward' AND created>$2`, [me.id, Date.now() - 30 * DAY]);
  if (+d + +o.days > R.maxDays) throw [400, 'monthly_limit'];
  const base = Math.max(Date.now(), +me.sub_until || 0);
  await db.q(`UPDATE users SET pts=pts-$1, sub_until=$2, plan=CASE WHEN plan IS NULL OR plan IN ('free','') THEN 'pro' ELSE plan END WHERE id=$3`, [cost, base + o.days * DAY, me.id]);
  await db.q('INSERT INTO payments (id,user_id,kind,ref,amount,status,created,method) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [uid(), me.id, 'reward', 'days', +o.days, 'paid', Date.now(), 'points:' + cost]);
  await audit(me.login, 'redeem', '', { days: o.days, cost });
  const [u] = await db.q('SELECT * FROM users WHERE id=$1', [me.id]); return { user: pub(u), cost };
}, 1);
const aiBonus = lv => lv >= 12 ? 40 : lv >= 8 ? 20 : lv >= 5 ? 10 : lv >= 3 ? 5 : 0;
/* ---------------- AI tutor (Anthropic API, optional) ---------------- */
const AIK = k => process.env[k] || ((CFG.ai_keys || {})[k]) || '';
const AIPROV = () => [
  { id: 'gemini', key: AIK('GEMINI_API_KEY'), url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', models: (process.env.GEMINI_MODELS || (CFG.ai_keys || {}).GEMINI_MODELS || 'gemini-2.5-flash,gemini-2.5-flash-lite,gemini-2.0-flash').split(',') },
  { id: 'openrouter', key: AIK('OPENROUTER_API_KEY'), url: 'https://openrouter.ai/api/v1/chat/completions', models: (process.env.OPENROUTER_MODEL || 'openrouter/free').split(',') },
  { id: 'nvidia', key: AIK('NVIDIA_API_KEY'), url: 'https://integrate.api.nvidia.com/v1/chat/completions', models: (process.env.NVIDIA_TEXT_MODELS || 'meta/llama-3.3-70b-instruct,qwen/qwen2.5-72b-instruct').split(',') },
  { id: 'groq', key: AIK('GROQ_API_KEY'), url: 'https://api.groq.com/openai/v1/chat/completions', models: (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').split(',') },
  { id: 'claude', key: AIK('ANTHROPIC_API_KEY'), claude: true, models: (process.env.TUTOR_MODEL || 'claude-haiku-5-5').split(',') }].filter(p => p.key);
const aiOn = () => AIPROV().length > 0;
async function aiChat(system, msgs) {
  let last = 'no_provider';
  for (const p of AIPROV()) for (const model of p.models.map(x => x.trim()).filter(Boolean)) {
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
      let r, j, text;
      if (p.claude) { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal, headers: { 'x-api-key': p.key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 900, system, messages: msgs }) }); j = await r.json(); text = (j.content || []).map(x => x.text || '').join(''); }
      else { r = await fetch(p.url, { method: 'POST', signal: ctl.signal, headers: { authorization: 'Bearer ' + p.key, 'content-type': 'application/json', 'HTTP-Referer': process.env.APP_URL || 'https://manabi.app', 'X-Title': 'Manabi' }, body: JSON.stringify({ model, max_tokens: 900, temperature: 0.6, messages: [{ role: 'system', content: system }, ...msgs] }) }); j = await r.json(); text = (((j.choices || [])[0] || {}).message || {}).content || ''; }
      clearTimeout(tm);
      if (r.ok && text && text.trim()) return { text: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), via: p.id + ':' + model };
      last = p.id + ':' + r.status; console.error('ai', p.id, model, r.status, JSON.stringify(j).slice(0, 200));
    } catch (e) { last = p.id + ':' + (e.name || 'err'); console.error('ai', p.id, model, e.message); }
  }
  throw [502, 'ai_busy'];
}
const TUSE = new Map();
/* ---------------- automatic translation of English UI/content into the learner's language (cached forever) ---------------- */
const TRL = { hi: 'Hindi', ur: 'Urdu', ne: 'Nepali', si: 'Sinhala', zh: 'Simplified Chinese', zt: 'Traditional Chinese', ko: 'Korean', mn: 'Mongolian', vi: 'Vietnamese', id: 'Indonesian', fil: 'Filipino (Tagalog)', th: 'Thai', ms: 'Malay', my: 'Burmese', km: 'Khmer', lo: 'Lao', uz: 'Uzbek', kk: 'Kazakh', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', fa: 'Persian', tr: 'Turkish', sw: 'Swahili', ta: 'Tamil', te: 'Telugu' };
const trH = t => require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 20);
const TRBUSY = new Set();
route('POST', '/api/tr', async ({ body, ip }) => {
  const lang = String(body.lang || ''); if (!TRL[lang]) throw [400, 'bad_lang'];
  const items = [...new Set((Array.isArray(body.items) ? body.items : []).map(x => String(x).trim()).filter(x => x && x.length <= 500))].slice(0, 120);
  const out = {}; if (!items.length) return { tr: out };
  const hs = items.map(trH);
  const rows = await db.q(`SELECT h, out FROM tr_cache WHERE lang=$1 AND h IN (${hs.map((_, i) => '$' + (i + 2)).join(',')})`, [lang, ...hs]);
  const got = new Map(rows.map(r => [r.h, r.out])); const miss = [];
  items.forEach((t, i) => got.has(hs[i]) ? out[t] = got.get(hs[i]) : miss.push(t));
  if (!miss.length || !aiOn() || limited(ip, 'tr', 120, 3600e3)) return { tr: out, pending: miss.length };
  const batch = miss.filter(t => !TRBUSY.has(lang + t)).slice(0, 30); if (!batch.length) return { tr: out, pending: miss.length };
  batch.forEach(t => TRBUSY.add(lang + t));
  try {
    const sys = `You translate short UI and learning-content strings of a Japanese-learning app for foreign workers in Japan from English into ${TRL[lang]}. Return ONLY a JSON array of strings, same length and order as the input. Keep Japanese text, emoji, numbers, symbols, brand names (Manabi, LINE, JLPT, JFT, XP) and placeholders unchanged. Natural, simple, polite wording.`;
    const r = await aiChat(sys, [{ role: 'user', content: JSON.stringify(batch) }]);
    const m = r.text.match(/\[[\s\S]*\]/); const arr = m ? JSON.parse(m[0]) : [];
    if (Array.isArray(arr) && arr.length === batch.length) for (let i = 0; i < batch.length; i++) { const v = String(arr[i] || '').trim(); if (!v) continue; out[batch[i]] = v; await db.q('INSERT INTO tr_cache (lang,h,src,out,created) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (lang, h) DO NOTHING', [lang, trH(batch[i]), batch[i], v.slice(0, 1500), Date.now()]); }
  } catch (e) { console.error('tr', lang, e && e.message || e); } finally { batch.forEach(t => TRBUSY.delete(lang + t)); }
  return { tr: out, pending: miss.filter(t => !(t in out)).length };
});
const tLimit = me => STAFF.includes(me.role) ? 500 : (CFG.tutor_daily == null ? 30 : +CFG.tutor_daily) + aiBonus(lvOf(me.xpt));
const tKey = me => me.id + ':' + new Date().toISOString().slice(0, 10);
route('GET', '/api/tutor/status', async ({ me }) => ({ on: aiOn(), limit: tLimit(me), left: Math.max(0, tLimit(me) - (TUSE.get(tKey(me)) || 0)) }), 1);
route('POST', '/api/tutor', async ({ me, body }) => {
  if (!aiOn()) throw [503, 'tutor_off'];
  const k = tKey(me), used = TUSE.get(k) || 0; if (used >= tLimit(me)) throw [429, 'daily_limit'];
  const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clean(m.content, 2000) })).filter(m => m.content);
  while (msgs.length && msgs[0].role !== 'user') msgs.shift(); if (!msgs.length) throw [400, 'empty'];
  const c = body.ctx || {};
  const system = `You are "Manabi Sensei", a warm, encouraging, expert Japanese teacher inside the Manabi Japanese academy app (learners: caregivers / technical intern trainees, JLPT N5-N1, JFT-Basic).
Reply in the learner's language: ${clean(c.lang, 30) || 'English'} (Japanese examples always in Japanese with readings in hiragana in parentheses after kanji words).
Learner info: latest mock ${clean(c.level, 30) || 'unknown'}; frequent mistakes: ${clean(c.weak, 300) || 'none'}; XP ${+c.xp || 0}.
Be concise and practical: short explanations, 2-4 natural examples, correct mistakes kindly (show ❌ → ✅ and why), adapt to the learner's level, use polite caregiving Japanese where relevant.
For role-play, play the other person and continue one line at a time. Never discuss topics unrelated to learning Japanese, work life in Japan, or caregiving communication; politely steer back.`;
  const out = await aiChat(system, msgs);
  TUSE.set(k, used + 1);
  return { reply: out.text, left: Math.max(0, tLimit(me) - used - 1) };
}, 1);
/* ---------------- natural Japanese voice via VOICEVOX engine (optional, e.g. on the home server) ---------------- */
const TTS_URL = (process.env.TTS_URL || '').replace(/\/$/, ''), TTS_SPK = +(process.env.TTS_SPEAKER || 2);
const TTSC = new Map();
/* natural Japanese voice: Azure neural (preferred) or VOICEVOX; every sentence is generated once and kept in the database */
const AZ_KEY = () => AIK('AZURE_TTS_KEY'), AZ_REG = () => AIK('AZURE_TTS_REGION') || 'japaneast';
const AZ_VOICE = () => AIK('AZURE_TTS_VOICE') || 'ja-JP-NanamiNeural';
function ttsOn() { return !!(TTS_URL || AZ_KEY()); }
const xmlEsc = t => t.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
route('GET', '/api/tts', async ({ query, ip }) => {
  if (!ttsOn()) throw [404, 'tts_off'];
  const t = String(query.t || '').replace(/\[[^\]]*\]/g, '').slice(0, 300).trim(); if (!t) throw [400, 'empty'];
  const rate = Math.min(1.5, Math.max(0.5, +query.r || 1)), voice = AZ_KEY() ? AZ_VOICE() : 'vv' + TTS_SPK;
  const key = require('crypto').createHash('sha1').update(voice + '|' + rate + '|' + t).digest('hex');
  if (TTSC.has(key)) { const c = TTSC.get(key); return { __raw: c.b, type: c.m }; }
  const [row] = await db.q('SELECT audio, mime FROM tts_cache WHERE h=$1', [key]);
  if (row) { const b = Buffer.from(row.audio, 'base64'); if (TTSC.size > 300) TTSC.delete(TTSC.keys().next().value); TTSC.set(key, { b, m: row.mime }); return { __raw: b, type: row.mime }; }
  if (limited(ip, 'tts', 400, 3600e3)) throw [429, 'too_many'];
  let buf, mime;
  if (AZ_KEY()) {
    const pct = Math.round((rate - 1) * 100), style = /Nanami/.test(voice) ? 'cheerful' : '';
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="ja-JP"><voice name="${voice}">${style ? `<mstts:express-as style="${style}">` : ''}<prosody rate="${pct >= 0 ? '+' : ''}${pct}%">${xmlEsc(t)}</prosody>${style ? '</mstts:express-as>' : ''}</voice></speak>`;
    const r = await fetch(`https://${AZ_REG()}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': AZ_KEY(), 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'manabi' }, body: ssml });
    if (!r.ok) { console.error('azure tts', r.status, (await r.text()).slice(0, 200)); throw [502, 'tts_error']; }
    buf = Buffer.from(await r.arrayBuffer()); mime = 'audio/mpeg';
  } else {
    const q = await (await fetch(`${TTS_URL}/audio_query?speaker=${TTS_SPK}&text=${encodeURIComponent(t)}`, { method: 'POST' })).json();
    q.speedScale = rate; q.volumeScale = 1.2;
    const r = await fetch(`${TTS_URL}/synthesis?speaker=${TTS_SPK}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q) });
    if (!r.ok) throw [502, 'tts_error']; buf = Buffer.from(await r.arrayBuffer()); mime = 'audio/wav';
  }
  if (buf.length < 900000) await db.q('INSERT INTO tts_cache (h,audio,mime,created) VALUES ($1,$2,$3,$4) ON CONFLICT (h) DO NOTHING', [key, buf.toString('base64'), mime, Date.now()]);
  if (TTSC.size > 300) TTSC.delete(TTSC.keys().next().value); TTSC.set(key, { b: buf, m: mime });
  return { __raw: buf, type: mime };
});
/* ---------------- teacher's own recorded voice ---------------- */
const vnorm = t => String(t || '').replace(/\[[^\]]*\]/g, '').replace(/[～〜]/g, '').trim().slice(0, 300);
const vkey = t => { let h = 0x811c9dc5; for (const ch of t) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0') + t.length.toString(16); };
let VKEYS = null, IKEYS = null;
async function voiceKeys() { if (!VKEYS) VKEYS = (await db.q('SELECT k FROM voices')).map(r => r.k); return VKEYS; }
async function imgKeys() { if (!IKEYS) IKEYS = (await db.q('SELECT k FROM media')).map(r => r.k); return IKEYS; }
route('GET', '/api/voices', async () => ({ keys: await voiceKeys(), imgs: await imgKeys() }));
route('GET', '/api/img/:k', async ({ params }) => { const [v] = await db.q('SELECT img, mime FROM media WHERE k=$1', [String(params.k).slice(0, 40)]); if (!v) throw [404, 'not_found']; return { __raw: Buffer.from(v.img, 'base64'), type: v.mime || 'image/jpeg' }; });
route('POST', '/api/imgs', async ({ me, body, ip }) => {
  if (!STAFF.includes(me.role)) throw [403, 'forbidden']; if (limited(ip, 'img', 300, 3600e3)) throw [429, 'too_many'];
  const txt = vnorm(body.text); if (!txt) throw [400, 'empty'];
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.img || '')); if (!m || m[2].length > 1.2e6) throw [400, 'bad_image'];
  const k = vkey(txt); await db.q('DELETE FROM media WHERE k=$1', [k]);
  await db.q('INSERT INTO media (k,txt,img,mime,by_name,created) VALUES ($1,$2,$3,$4,$5,$6)', [k, txt, m[2], m[1], me.name, Date.now()]); IKEYS = null; return { ok: true, k };
}, 1);
route('DELETE', '/api/imgs/:k', async ({ me, params }) => { if (!STAFF.includes(me.role)) throw [403, 'forbidden']; await db.q('DELETE FROM media WHERE k=$1', [String(params.k).slice(0, 40)]); IKEYS = null; return { ok: true }; }, 1);
route('GET', '/api/voices/list', async ({ me }) => { if (!STAFF.includes(me.role)) throw [403, 'forbidden']; return { voices: (await db.q('SELECT k, txt, by_name, created FROM voices ORDER BY created DESC LIMIT 500')).map(v => ({ ...v, created: +v.created })) }; }, 1);
route('GET', '/api/voice/:k', async ({ params }) => {
  const [v] = await db.q('SELECT audio, mime FROM voices WHERE k=$1', [String(params.k).slice(0, 40)]); if (!v) throw [404, 'not_found'];
  return { __raw: Buffer.from(v.audio, 'base64'), type: v.mime || 'audio/mp4' };
});
route('POST', '/api/voices', async ({ me, body, ip }) => {
  if (!STAFF.includes(me.role)) throw [403, 'forbidden']; if (limited(ip, 'voice', 400, 3600e3)) throw [429, 'too_many'];
  const txt = vnorm(body.text); if (!txt) throw [400, 'empty'];
  const m = /^data:(audio\/(?:mp4|webm|ogg|mpeg|aac|x-m4a|wav))(?:;codecs=[^;,]+)?;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.audio || ''));
  if (!m || m[2].length > 1.4e6) throw [400, 'bad_audio'];
  const k = vkey(txt); await db.q('DELETE FROM voices WHERE k=$1', [k]);
  await db.q('INSERT INTO voices (k,txt,audio,mime,by_id,by_name,created) VALUES ($1,$2,$3,$4,$5,$6,$7)', [k, txt, m[2], m[1], me.id, me.name, Date.now()]);
  VKEYS = null; await audit(me.login, 'voice_save', txt.slice(0, 60)); return { ok: true, k };
}, 1);
route('DELETE', '/api/voices/:k', async ({ me, params }) => { if (!STAFF.includes(me.role)) throw [403, 'forbidden']; await db.q('DELETE FROM voices WHERE k=$1', [String(params.k).slice(0, 40)]); VKEYS = null; return { ok: true }; }, 1);
/* ---------------- encrypted backup / restore ---------------- */
const zlib = require('zlib');
const BACKUP_PUBKEY = (process.env.BACKUP_PUBKEY || '').replace(/\\n/g, '\n');
const TABLES = ['users', 'slots', 'bookings', 'payments', 'config', 'audit', 'reviews', 'messages', 'notices', 'reports', 'orgs', 'ticket_msgs', 'voices', 'media'];
async function dumpAll() { const out = { v: 1, at: Date.now(), tables: {} }; for (const t of TABLES) out.tables[t] = await db.q(`SELECT * FROM ${t}`); return out; }
function encrypt(obj) {
  if (!BACKUP_PUBKEY) throw [503, 'backup_key_missing'];
  const data = zlib.gzipSync(Buffer.from(JSON.stringify(obj))), key = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv); const d = Buffer.concat([c.update(data), c.final(), c.getAuthTag()]);
  const k = crypto.publicEncrypt({ key: BACKUP_PUBKEY, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
  return { v: 1, alg: 'RSA-OAEP-256+A256GCM+gzip', at: obj.at, k: k.toString('base64'), iv: iv.toString('base64'), d: d.toString('base64') };
}
// Public on purpose: the file is encrypted with the owner's public key — only the private key (kept by the owner) can open it.
route('GET', '/api/backup.enc', async ({ ip }) => { if (limited(ip, 'backup', 6, 3600e3)) throw [429, 'too_many']; return encrypt(await dumpAll()); });
route('POST', '/api/admin/restore', async ({ me, body }) => {
  if (me.role !== 'dev') throw [403, 'dev_only'];
  const T = body && body.tables; if (!T || !Array.isArray(T.users) || !T.users.length) throw [400, 'bad_backup'];
  let n = 0;
  for (const t of TABLES) {
    const rows = Array.isArray(T[t]) ? T[t] : []; if (!rows.length) continue;
    const cols = Object.keys(rows[0]).filter(c => /^[a-z_]+$/.test(c)); const key = t === 'config' ? 'k' : 'id';
    for (const r of rows) {
      const vals = cols.map(c => r[c] === undefined ? null : r[c]);
      const ph = cols.map((_, i) => '$' + (i + 1)).join(',');
      const upd = cols.filter(c => c !== key).map(c => `${c}=EXCLUDED.${c}`).join(',');
      try { await db.q(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${ph}) ON CONFLICT (${key}) DO ${upd ? 'UPDATE SET ' + upd : 'NOTHING'}`, vals); n++; } catch (e) { /* skip bad row */ }
    }
  }
  await loadConfig(); await audit(me.login, 'restore', '', { rows: n, from: body.at || null }); return { ok: true, rows: n };
}, 1);
/* ---------------- server ---------------- */
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://talukdershorifs-boop.github.io,http://localhost:8765,http://127.0.0.1:8765,http://localhost:8080').split(',').map(s => s.trim()).filter(Boolean);
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Permitted-Cross-Domain-Policies': 'none' };
const corsFor = o => ({ 'Access-Control-Allow-Origin': ORIGINS.includes('*') ? '*' : ORIGINS.includes(o) ? o : ORIGINS[0], Vary: 'Origin', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS' });
const server = http.createServer(async (req, res) => {
  const CORS = corsFor(req.headers.origin || '');
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...SEC }); res.end(JSON.stringify(obj)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.writeHead(302, { Location: APP_URL }); return res.end(); }
  const r = R.find(x => x.m === req.method && x.re.test(u.pathname));
  if (!r) return send(404, { error: 'not_found' });
  let raw = ''; for await (const c of req) { raw += c; if (raw.length > (u.pathname === '/api/admin/restore' ? 60e6 : /^\/api\/(reports|tickets|voices|imgs)/.test(u.pathname) ? 1.6e6 : 400000)) return send(413, { error: 'too_large' }); }
  let body = {}; if (raw && !u.pathname.includes('webhook')) { try { body = JSON.parse(raw); } catch (_) { return send(400, { error: 'bad_json' }); } }
  const ctx = { body, raw, headers: req.headers, query: Object.fromEntries(u.searchParams), params: u.pathname.match(r.re).groups || {}, ip: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0], ua: req.headers['user-agent'] || '' };
  try {
    if (r.auth) {
      const tok = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
      const [me] = tok ? await db.q('SELECT * FROM users WHERE id=$1', [tok.uid]) : [];
      if (!me || !+me.active || (+tok.tv || 0) !== (+me.tv || 0)) return send(401, { error: 'login_required' });
      ctx.me = me;
      if (CFG.maintenance && !STAFF.includes(me.role) && !/\/api\/(me|config)$/.test(u.pathname)) return send(503, { error: 'maintenance' });
    }
    const out = await r.fn(ctx);
    if (out && out.__raw) { res.writeHead(200, { 'Content-Type': out.type, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff', ...CORS }); return res.end(out.__raw); }
    send(200, out);
  } catch (e) {
    if (Array.isArray(e)) return send(e[0], { error: e[1] });
    console.error(e); send(500, { error: 'server_error' });
    if (!global.__lastErrAlert || Date.now() - global.__lastErrAlert > 10 * 60e3) { global.__lastErrAlert = Date.now(); alertOwner('🔥 Server error: ' + req.method + ' ' + (req.url || '').split('?')[0] + '\n' + String(e && e.message || e).slice(0, 500)); }
  }
});
initDb().then(() => server.listen(PORT, () => console.log('Manabi API on', PORT, db.kind))).catch(e => { console.error(e); process.exit(1); });
