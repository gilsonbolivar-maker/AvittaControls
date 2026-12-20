import {
  ChevronLeft,
  ChevronRight,
  CalendarHeart,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import type { Activity } from '../types/avitta';
import {
  addDaysToKey,
  calculateStreak,
  formatClock,
  getDateKey,
  formatDateFriendly,
} from '../utils/avittaRules';
import { dayStats, planned, weekOf } from '../utils/week';
const names = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
type Props = {
  activities: Activity[];
  date: string;
  select: (date: string) => void;
};

export function Week({ activities, date, select }: Props) {
  const days = weekOf(date),
    stats = dayStats(activities, date);
  return (
    <section className="week card-3d">
      <div className="flex justify-between items-center">
        <button
          aria-label="Semana anterior"
          onClick={() => select(addDaysToKey(date, -7))}
        >
          <ChevronLeft />
        </button>
        <button
          className="flex gap-2 items-center text-accent"
          onClick={() => select(getDateKey())}
        >
          <CalendarHeart size={18} />
          Hoje
        </button>
        <button
          aria-label="Próxima semana"
          onClick={() => select(addDaysToKey(date, 7))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          const s = dayStats(activities, d);
          return (
            <button
              key={d}
              aria-label={
                formatDateFriendly(d, d) + ', ' + s.total + ' atividades'
              }
              aria-pressed={date === d}
              onClick={() => select(d)}
            >
              {names[i]}
              <strong>{d.slice(-2)}</strong>
              <span>
                {s.done > 0 ? '●' : ''}
                {s.pending > 0 ? '○' : ''}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex justify-between px-2 mt-3 text-sm">
        <span>
          {stats.done} de {stats.total}{' '}
          {stats.done === 1 ? 'concluída' : 'concluídas'}
        </span>
        <strong className="text-accent">{stats.percent}%</strong>
      </div>
      <progress className="w-full" max={100} value={stats.percent} />
    </section>
  );
}
export function Evolution({ activities }: { activities: Activity[] }) {
  const today = getDateKey(),
    days = weekOf(today),
    stats = days.map((d) => dayStats(activities, d));
  const count = (key: keyof (typeof stats)[number]) =>
    stats.reduce((sum, d) => sum + d[key], 0);
  const total = count('total'),
    max = Math.max(1, ...stats.map((s) => s.total));
  const groups = ['onTime', 'late', 'pending'] as const;
  const labels = ['No prazo', 'Tardias', 'Pendentes'];
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">Minha evolução</h1>
      <div className="card-3d rounded-3xl p-5 text-center">
        <strong className="text-5xl text-accent">
          {total ? Math.round((100 * count('done')) / total) : 0}%
        </strong>
        <p className="mt-2">
          {count('done')} de {total} na semana
        </p>
        <p className="text-ink-muted">
          {calculateStreak(activities)}{' '}
          {calculateStreak(activities) === 1 ? 'dia' : 'dias'} de constância
        </p>
      </div>
      <div className="card-3d rounded-3xl p-4">
        <h2 className="font-bold">Semana atual</h2>
        <div className="grid grid-cols-7 gap-2 mt-5">
          {stats.map((s, i) => (
            <div
              className="text-center text-xs"
              key={days[i]}
              aria-label={
                names[i] +
                ': ' +
                groups.map((g, j) => s[g] + ' ' + labels[j]).join(', ')
              }
            >
              <div className="flex flex-col justify-end items-center h-44 border-b border-white/20 mb-2">
                <span className="mb-1">{s.total}</span>
                {groups.map((key) => (
                  <div
                    className={'column ' + key}
                    key={key}
                    style={{ height: (140 * s[key]) / max }}
                  />
                ))}
              </div>
              <span className={days[i] === today ? 'text-accent' : ''}>
                {names[i]}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-between text-xs mt-5 gap-2">
          {groups.map((g, i) => (
            <span key={g}>
              <i className={'dot ' + g} /> {count(g)} {labels[i]}
            </span>
          ))}
        </div>
        <p className="mt-5 text-sm text-ink-muted">
          Cada barra representa o dia agendado. O prazo termina ao fim da
          duração prevista ou, sem horário, no fim do dia. Tentativas
          interrompidas ficam no Histórico.
        </p>
      </div>
    </section>
  );
}
export function Discipline({
  activities,
  start,
  create,
  change,
}: {
  change: (a: Activity) => void;
  activities: Activity[];
  start: (a: Activity) => void;
  create: () => void;
}) {
  const list = activities
    .filter(planned)
    .sort(
      (a, b) =>
        Number(!!b.elapsedSeconds) - Number(!!a.elapsedSeconds) ||
        (a.date + (a.scheduledTime || '')).localeCompare(
          b.date + (b.scheduledTime || ''),
        ),
    );
  return (
    <section className="space-y-4">
      <h1 className="font-bold text-3xl">Disciplina</h1>
      <p className="text-ink-muted">
        Escolha uma atividade. Nos dois modos, a conclusão exige uma foto.
      </p>
      <div className="card-3d p-5 rounded-2xl space-y-2">
        <strong className="flex gap-2 text-accent">
          <ShieldCheck />
          Foco Offline
        </strong>
        <p>
          Ligue o Modo Avião e desligue o Wi-Fi. Se a conexão voltar durante o
          foco, o tempo será zerado.
        </p>
        <strong className="flex gap-2 text-accent">
          <Wifi />
          Foco Online
        </strong>
        <p>
          Use a internet para estudar ou trabalhar. O relógio continua em outras
          abas enquanto a sessão estiver aberta. O AVITTA não bloqueia outros
          aplicativos.
        </p>
      </div>
      {list.map((a) => (
        <article key={a.id} className="card-3d p-4 rounded-2xl space-y-2">
          <p className="text-sm text-ink-muted">
            {formatDateFriendly(a.date, getDateKey())} {a.scheduledTime} ·{' '}
            {a.durationMinutes} min · {a.online ? 'Online' : 'Offline'}
          </p>
          <h2 className="font-bold break-words">{a.title}</h2>
          {!a.elapsedSeconds && (
            <button
              className="text-accent block py-2"
              onClick={() => change(a)}
            >
              Mudar para {a.online ? 'Offline' : 'Online'}
            </button>
          )}
          <button className="action w-full" onClick={() => start(a)}>
            {a.elapsedSeconds
              ? 'Retomar em ' + formatClock(a.elapsedSeconds)
              : 'Entrar no Foco'}
          </button>
        </article>
      ))}
      <button className="btn-3d-soft rounded-2xl w-full p-4" onClick={create}>
        Nova atividade
      </button>
    </section>
  );
}
