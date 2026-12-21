// AVITTA · servidor de avisos (Cloudflare Worker + D1 + Cron a cada minuto).
// O app manda os horários dos avisos; na hora certa o Worker envia Web Push
// (VAPID + aes128gcm, RFC 8291/8292), mesmo com o app fechado.
// Variáveis: DB (D1), VAPID_PUBLIC (texto), VAPID_PRIVATE (JWK, segredo),
// VAPID_SUBJECT, ALLOWED_ORIGINS (lista separada por vírgula).

const enc = new TextEncoder();
const MAX_REMINDERS = 200;
const HORIZON = 15 * 24 * 3600e3;

export const b64u = {
  enc(buf) {
    let s = '';
    for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// RFC 8291: cifra a mensagem para a assinatura do navegador.
export async function encryptPayload(sub, text, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPublic = b64u.dec(sub.keys.p256dh);
  const authSecret = b64u.dec(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const prkKey = await hmac(authSecret, shared);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(text), new Uint8Array([2]))));
  const header = new Uint8Array(21);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  return concat(header, asPublic, cipher);
}

// RFC 8292: assinatura VAPID (JWT ES256).
export async function vapidAuth(endpoint, env, cache) {
  const aud = new URL(endpoint).origin;
  if (cache?.has(aud)) return cache.get(aud);
  const head = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u.enc(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT })));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  const value = `vapid t=${head}.${body}.${b64u.enc(sig)}, k=${env.VAPID_PUBLIC}`;
  cache?.set(aud, value);
  return value;
}

export async function sendPush(sub, message, env, ttl = 1800, cache) {
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuth(sub.endpoint, env, cache),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high',
    },
    body: await encryptPayload(sub, JSON.stringify(message)),
  });
  return res.status;
}

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || '',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}
const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
const text = (v, max) => String(v ?? '').slice(0, max);
const validId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(v);

async function ensureSchema(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS subs (id TEXT PRIMARY KEY, token TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, updated INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS reminders (sub_id TEXT NOT NULL, tag TEXT NOT NULL, at INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, sent INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sub_id, tag))'),
    db.prepare('CREATE INDEX IF NOT EXISTS reminders_due ON reminders (sent, at)'),
  ]);
}

async function handle(req, env) {
  const h = cors(req, env);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  const path = new URL(req.url).pathname;
  if (req.method === 'GET' && path === '/key') return json({ key: env.VAPID_PUBLIC }, 200, h);
  if (req.method !== 'POST') return json({ error: 'not found' }, 404, h);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'json' }, 400, h); }
  if (!validId(b.id) || !validId(b.token)) return json({ error: 'id' }, 400, h);
  await ensureSchema(env.DB);
  const row = await env.DB.prepare('SELECT token FROM subs WHERE id = ?').bind(b.id).first();
  if (row && row.token !== b.token) return json({ error: 'token' }, 403, h);

  if (path === '/unsubscribe') {
    if (row) await env.DB.batch([
      env.DB.prepare('DELETE FROM reminders WHERE sub_id = ?').bind(b.id),
      env.DB.prepare('DELETE FROM subs WHERE id = ?').bind(b.id),
    ]);
    return json({ ok: true }, 200, h);
  }
  if (path !== '/sync') return json({ error: 'not found' }, 404, h);

  const s = b.subscription;
  if (!s || typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://') || !s.keys?.p256dh || !s.keys?.auth)
    return json({ error: 'subscription' }, 400, h);
  const now = Date.now();
  const list = (Array.isArray(b.reminders) ? b.reminders : [])
    .filter((r) => Number.isFinite(r.at) && r.at > now - 60e3 && r.at < now + HORIZON)
    .slice(0, MAX_REMINDERS);
  const stmts = [
    env.DB.prepare('INSERT INTO subs (id, token, endpoint, p256dh, auth, updated) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, updated = excluded.updated')
      .bind(b.id, b.token, text(s.endpoint, 1000), text(s.keys.p256dh, 200), text(s.keys.auth, 100), now),
    env.DB.prepare('DELETE FROM reminders WHERE sub_id = ? AND sent = 0').bind(b.id),
    ...list.map((r) => env.DB.prepare('INSERT OR IGNORE INTO reminders (sub_id, tag, at, title, body) VALUES (?, ?, ?, ?, ?)')
      .bind(b.id, text(r.tag, 120), Math.round(r.at), text(r.title, 80), text(r.body, 200))),
  ];
  await env.DB.batch(stmts);
  if (b.test) {
    const status = await sendPush(s, { title: 'AVITTA', body: 'Avisos ligados. Eles vão chegar mesmo com o app fechado.', tag: 'avitta-test' }, env, 600);
    return json({ ok: true, count: list.length, test: status }, 200, h);
  }
  return json({ ok: true, count: list.length }, 200, h);
}

async function tick(env) {
  await ensureSchema(env.DB);
  // Plano grátis: no máximo 50 chamadas externas por execução. O que sobrar sai no minuto seguinte.
  const perRun = Number(env.MAX_PER_RUN) || 40;
  const now = Date.now();
  const due = await env.DB.prepare(
    'SELECT r.sub_id, r.tag, r.title, r.body, s.endpoint, s.p256dh, s.auth FROM reminders r JOIN subs s ON s.id = r.sub_id WHERE r.sent = 0 AND r.at <= ? AND r.at > ? ORDER BY r.at LIMIT ?',
  ).bind(now + 20e3, now - 15 * 60e3, perRun).all();
  const gone = new Set();
  const vapid = new Map();
  for (const r of due.results) {
    if (gone.has(r.sub_id)) continue;
    let status = 0;
    try {
      status = await sendPush({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, { title: r.title, body: r.body, tag: r.tag }, env, 1800, vapid);
    } catch { status = 0; }
    if (status === 404 || status === 410) {
      gone.add(r.sub_id);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM reminders WHERE sub_id = ?').bind(r.sub_id),
        env.DB.prepare('DELETE FROM subs WHERE id = ?').bind(r.sub_id),
      ]);
    } else {
      await env.DB.prepare('UPDATE reminders SET sent = ? WHERE sub_id = ? AND tag = ?').bind(status >= 200 && status < 300 ? 1 : 2, r.sub_id, r.tag).run();
    }
  }
  await env.DB.prepare('DELETE FROM reminders WHERE at < ?').bind(now - 2 * 24 * 3600e3).run();
}

export default {
  fetch: (req, env) => handle(req, env).catch(() => json({ error: 'server' }, 500, cors(req, env))),
  scheduled: (_ev, env, ctx) => ctx.waitUntil(tick(env)),
};
