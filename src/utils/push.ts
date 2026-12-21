// Avisos com o app fechado: o app manda os horários para o servidor de avisos
// (Cloudflare Worker em push-service/), que envia o aviso na hora certa.
// Precisa de internet na hora do aviso. No iPhone, só com o app instalado na Tela de Início.

export const PUSH_API: string =
  import.meta.env.VITE_PUSH_API || 'https://avitta-avisos.gbolivarf.workers.dev';
const VAPID_PUBLIC =
  'BONk2rkqDwrHIJUK6rNzQWNvDOR8QgrL4FlVx_0xRIisQRbW3b9xYrhSnPnBsgD_hbdOnJla8QlQe5Qomx4sysY';
const STORE = 'avitta-push';

export type PushReminder = { at: number; tag: string; title: string; body: string };

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function identity(): { id: string; token: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved?.id && saved?.token) return saved;
  } catch { /* ignora */ }
  const fresh = { id: randomId(), token: randomId() };
  localStorage.setItem(STORE, JSON.stringify(fresh));
  return fresh;
}
function keyBytes(b64: string) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function subscription() {
  const reg = await navigator.serviceWorker.ready;
  return (
    (await reg.pushManager.getSubscription()) ||
    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) })
  );
}

/** Envia a lista de avisos futuros. Com test=true o servidor manda um aviso de teste na hora. */
export async function syncPush(reminders: PushReminder[], test = false) {
  if (!pushSupported() || Notification.permission !== 'granted') throw Error('push');
  const sub = await subscription();
  const res = await fetch(PUSH_API + '/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...identity(), subscription: sub.toJSON(), reminders, test }),
  });
  if (!res.ok) throw Error('sync ' + res.status);
  return res.json() as Promise<{ ok: boolean; count: number; test?: number }>;
}

export async function disablePush() {
  try {
    await fetch(PUSH_API + '/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(identity()),
    });
    const reg = await navigator.serviceWorker.getRegistration();
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
  } catch { /* sem internet: o servidor apaga quando o aviso falhar */ }
}
