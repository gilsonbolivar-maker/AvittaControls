import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { reminders } from '../utils/week';
import { disablePush, pushSupported, syncPush, type PushReminder } from '../utils/push';
import type { Activity } from '../types/avitta';

export function Alerts({
  activities,
  focus,
  go,
}: {
  activities: Activity[];
  focus: boolean;
  go: (date: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [now, setNow] = useState(Date.now);
  const [read, setRead] = useState(() =>
    Number(localStorage.getItem('avitta-read') || 0),
  );
  const [enabled, enable] = useState(
    () =>
      localStorage.getItem('avitta-alerts') === 'yes' &&
      window.Notification?.permission === 'granted',
  );
  const [message, setMessage] = useState('');
  const [banner, show] = useState('');
  const sent = useRef(new Set<string>());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 5000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const items = reminders(activities, now);
  // Avisos com o app fechado: manda ao servidor os próximos avisos sempre que a lista muda.
  const upcoming: PushReminder[] = items
    .filter((i) => i.at > now)
    .map((i) => ({
      at: i.at,
      tag: i.key,
      title: 'AVITTA',
      body: (i.minutes ? 'Começa em 10 minutos' : 'Hora de começar') + ' · ' + i.activity.title,
    }));
  const upcomingKey = upcoming.map((u) => u.tag + u.body).join('|');
  const upcomingRef = useRef(upcoming);
  upcomingRef.current = upcoming;
  useEffect(() => {
    if (!enabled || !pushSupported()) return;
    const t = setTimeout(() => {
      syncPush(upcomingRef.current).catch(() => {});
    }, 2000);
    return () => clearTimeout(t);
  }, [enabled, upcomingKey]);
  const past = items.filter((i) => i.at <= now).reverse();
  const unread = past.filter((i) => i.at > read).length;
  useEffect(() => {
    if (focus) {
      show('');
      setOpen(false);
      return;
    }
    for (const item of past) {
      if (
        now - item.at >= 60000 ||
        sent.current.has(item.key) ||
        item.at <= read
      )
        continue;
      sent.current.add(item.key);
      const body =
        (item.minutes ? 'Começa em 10 minutos' : 'Hora de começar') +
        ' · ' +
        item.activity.title;
      show(body);
      if (enabled)
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => {
            if (!reg) throw Error();
            return reg.showNotification('AVITTA', { body, tag: item.key });
          })
          .catch(() =>
            setMessage('Avisos disponíveis apenas dentro do AVITTA.'),
          );
    }
  }, [past, now, focus, enabled, read]);
  useEffect(() => {
    if (banner) {
      const t = setTimeout(() => show(''), 10000);
      return () => clearTimeout(t);
    }
  }, [banner]);
  function mark() {
    const time = Date.now();
    setRead(time);
    localStorage.setItem('avitta-read', String(time));
  }
  async function toggle() {
    try {
      if (
        !enabled &&
        (!window.Notification ||
          !navigator.serviceWorker ||
          (await Notification.requestPermission()) !== 'granted' ||
          !(await navigator.serviceWorker.getRegistration()))
      )
        throw Error();
      localStorage.setItem('avitta-alerts', enabled ? 'no' : 'yes');
      enable(!enabled);
      setMessage('');
      if (enabled) {
        void disablePush();
      } else if (!pushSupported()) {
        setMessage('Neste aparelho os avisos só chegam com o AVITTA aberto. No iPhone, instale o app na Tela de Início para receber com ele fechado.');
      } else {
        try {
          await syncPush(upcomingRef.current, true);
          setMessage('Pronto. Enviamos um aviso de teste: os próximos chegam mesmo com o AVITTA fechado, se houver internet.');
        } catch {
          setMessage('Avisos ligados só com o AVITTA aberto. Sem internet agora para ligar os avisos com o app fechado. Tente de novo com internet.');
        }
      }
    } catch {
      setMessage('Avisos do aparelho indisponíveis. Use o sininho no AVITTA.');
    }
  }
  return (
    <div>
      <button
        aria-label={'Notificações, ' + unread + ' novas'}
        aria-expanded={open}
        className="relative p-3 text-accent"
        onClick={() => {
          setOpen(!open);
          mark();
          show('');
        }}
      >
        <Bell size={21} />
        {unread > 0 && (
          <b className="absolute top-0 right-0 rounded-full bg-accent text-black px-1 text-xs">
            {unread}
          </b>
        )}
      </button>
      {banner && !focus && !open && (
        <button
          role="status"
          className="alert14"
          onClick={() => {
            setOpen(true);
            mark();
            show('');
          }}
        >
          {banner}
        </button>
      )}
      {open && (
        <section className="alert14 space-y-3" aria-label="Avisos">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Notificações</h2>
            <button
              aria-label="Fechar avisos"
              onClick={() => setOpen(false)}
              className="p-2"
            >
              <X />
            </button>
          </div>
          <p className="text-sm">
            Avisos 10 minutos antes e no horário, mesmo com o AVITTA fechado.
            Precisa de internet na hora do aviso: em Modo Avião ele chega quando
            a internet voltar. No iPhone, só com o app instalado na Tela de Início.
          </p>
          <button className="text-accent py-2" onClick={toggle}>
            {enabled
              ? 'Desativar avisos do aparelho'
              : 'Ativar avisos do aparelho'}
          </button>
          {message && <p>{message}</p>}
          <h3 className="font-bold">Últimas 24 horas e próximos avisos</h3>
          {!items.length && (
            <p>Agende uma atividade com horário para receber avisos.</p>
          )}
          {[...past, ...items.filter((i) => i.at > now).slice(0, 12)].map(
            (i) => (
              <button
                className="block w-full border-t border-white/15 text-left pt-3 break-words"
                key={i.key}
                onClick={() => {
                  go(i.activity.date);
                  setOpen(false);
                  mark();
                }}
              >
                <span className="block text-sm text-accent">
                  {new Date(i.at).toLocaleString('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}{' '}
                  · {i.minutes ? '10 min antes' : 'Início'}
                </span>
                {i.activity.title}
              </button>
            ),
          )}
        </section>
      )}
    </div>
  );
}
