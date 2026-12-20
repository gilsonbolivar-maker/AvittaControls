import {Proof} from './Access';
import { useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Heart,
  History,
  PauseCircle,
  Target,
} from 'lucide-react';
import type { Activity } from '../types/avitta';
import {
  calculateCompletionStats,
  calculateStreak,
  formatClock,
  formatDateFriendly,
  formatDurationLabel,
  getDateKey,
} from '../utils/avittaRules';

interface HistoryViewProps {
  activities: Activity[];
}

type HistoryFilter = 'tudo' | 'cumpridas' | 'desistidas' | 'emergencias';

const TABS: { id: HistoryFilter; label: string }[] = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'cumpridas', label: 'Cumpridas' },
  { id: 'desistidas', label: 'Desistências' },
  { id: 'emergencias', label: 'Emergências' },
];

export function HistoryView({ activities }: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('tudo');
  const todayKey = getDateKey();
  const streak = calculateStreak(activities, todayKey);
  const stats = calculateCompletionStats(activities);

  const historyItems = activities
    .filter((a) => {
      if (filter === 'cumpridas') return a.status === 'cumprida';
      if (filter === 'desistidas') return a.status === 'desistida';
      if (filter === 'emergencias') return a.emergencies.length > 0;
      return (
        a.status === 'cumprida' ||
        a.status === 'interrompida' || a.status === 'desistida' ||
        a.emergencies.length > 0
      );
    })
    .sort((a, b) => {
      const da = a.finishedAt || a.createdAt;
      const db = b.finishedAt || b.createdAt;
      return db.localeCompare(da);
    });

  // Group by date
  const grouped = new Map<string, Activity[]>();
  for (const act of historyItems) {
    const arr = grouped.get(act.date) ?? [];
    arr.push(act);
    grouped.set(act.date, arr);
  }
  const orderedGroups = Array.from(grouped.entries()).sort(([a], [b]) =>
    b.localeCompare(a)
  );

  return (
    <section aria-labelledby="historico-heading" className="space-y-6">
      <div>
        <h1
          id="historico-heading"
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink"
        >
          Histórico
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          Cada passo dado conta. Olhe sua jornada com gentileza.
        </p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card-3d-featured rounded-2xl border border-accent/35 bg-accent-surface p-4">
          <p className="flex items-center gap-1.5 text-[13px] text-accent-soft">
            <Flame className="h-4 w-4 text-[#D7FF3F]" />
            Sequência
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ink">
            {streak}d
          </p>
        </div>

        <div className="card-3d rounded-2xl border border-line bg-surface p-4">
          <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            <Target className="h-4 w-4 text-accent" />
            Conclusão
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ink">
            {stats.completionRate}%
          </p>
        </div>

        <div className="card-3d rounded-2xl border border-line bg-surface p-4">
          <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            <CheckCircle2 className="h-4 w-4 text-accent" />
            Cumpridas
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ink">
            {stats.completed}
          </p>
        </div>

        <div className="card-3d rounded-2xl border border-line bg-surface p-4">
          <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            <PauseCircle className="h-4 w-4 text-accent" />
            Emergências
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-ink">
            {stats.emergenciesCount}
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div
        role="tablist"
        aria-label="Filtrar histórico"
        className="card-3d-inset grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-inset p-1.5 sm:grid-cols-4"
      >
        {TABS.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(t.id)}
              className={`min-h-[44px] rounded-xl px-3 text-[14px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'btn-3d bg-accent text-accent-ink'
                  : 'text-ink-secondary hover:bg-surface-raised hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Grouped records */}
      {orderedGroups.length === 0 ? (
        <div className="card-3d rounded-3xl border border-line bg-surface px-6 py-12 text-center">
          <History className="mx-auto h-8 w-8 text-ink-subtle" />
          <p className="mt-4 text-[18px] font-bold text-ink">
            Nenhum registro aqui ainda
          </p>
          <p className="mt-1.5 text-[15px] text-ink-muted">
            Suas atividades concluídas, pausas de emergência e reflexões aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {orderedGroups.map(([dateKey, items]) => (
            <div key={dateKey} className="space-y-3">
              <h2 className="border-b border-line pb-2 font-display text-[17px] font-bold text-ink-secondary">
                {formatDateFriendly(dateKey, todayKey)}
              </h2>

              <div className="space-y-3">
                {items.map((act) => (
                  <article
                    key={act.id}
                    className="card-3d rounded-2xl border border-line bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span
                        className={
                          act.status === 'cumprida'
                            ? 'font-semibold text-accent-soft'
                            : act.status === 'desistida'
                              ? 'font-semibold text-ink-secondary'
                              : 'font-semibold text-ink-muted'
                        }
                      >
                        {act.status === 'cumprida'
                          ? 'Cumprida'
                          : act.status === 'desistida'
                            ? 'Encerrada antes do fim'
                            : act.status==='interrompida'?'Interrompida':'Em andamento'}
                      </span>
                      <span className="font-mono tabular-nums text-ink-muted">
                        {formatClock(act.elapsedSeconds)} de{' '}
                        {formatDurationLabel(act.durationMinutes)} ·{' '}
                        <strong className="text-ink-secondary">
                          {act.reachedPercent}%
                        </strong>
                      </span>
                    </div>

                    <h3 className="mt-2 text-[18px] font-bold text-ink">
                      {act.title}
                    </h3>
                    <p className="mt-1 text-[14px] text-ink-muted">
                      Propósito: {act.purpose}
                    </p>

                    {/* Progress bar */}
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-inset">
                      <div
                        className="h-full rounded-full bg-accent/90"
                        style={{ width: `${act.reachedPercent}%` }}
                      />
                    </div>

                    {/* Feeling note on abandonment */}
                    {act.proofId && <Proof id={act.proofId}/>}
                    {act.status === 'desistida' && act.feelingNote && (
                      <div className="card-3d-inset mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-inset p-3.5 text-[14px]">
                        <Heart className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <div>
                          <p className="text-[12px] text-ink-muted">
                            Como você estava se sentindo:
                          </p>
                          <p className="mt-0.5 text-ink">
                            "{act.feelingNote}"
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Emergencies used */}
                    {act.emergencies.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-[13px] text-ink-secondary">
                        <p className="font-semibold text-[#D7FF3F]">
                          Emergências utilizadas: {act.emergencies.length}
                        </p>
                        {act.emergencies.map((ev, i) => {
                          const startTime = new Date(
                            ev.startedAt
                          ).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          return (
                            <p
                              key={ev.id}
                              className="font-mono tabular-nums text-ink-muted"
                            >
                              #{i + 1} às {startTime} · pausa de{' '}
                              {formatClock(ev.durationSeconds)}
                              {ev.timedOut ? ' (passou de 10 min)' : ''}
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
