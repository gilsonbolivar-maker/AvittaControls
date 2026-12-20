import {Week} from './Week'
import {
  CheckCircle2,
  Clock,
  Flame,
  Plane,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import type { Activity } from '../types/avitta';
import type { ConnectivityTransition } from '../hooks/useConnectivity';
import {
  calculateStreak,
  formatClock,
  formatDateFriendly,
  formatDurationLabel,
  getDateKey,
  sortTodayActivities,
} from '../utils/avittaRules';

interface TodayViewProps {
  date:string; select:(date:string)=>void;
  activities: Activity[];
  isOnline: boolean;
  isChecking: boolean;
  lastTransition: ConnectivityTransition;
  onClearTransition: () => void;
  onRecheckConnectivity: () => Promise<boolean>;
  onEnterFocus: (activity: Activity) => void;
  onDefineNew: () => void;
  onDeleteActivity: (activity: Activity) => void;
}

export function TodayView({
  date,select,activities,
  isOnline,
  isChecking,
  lastTransition,
  onClearTransition,
  onRecheckConnectivity,
  onEnterFocus,
  onDefineNew,
  onDeleteActivity,
}: TodayViewProps) {
  const todayKey = getDateKey();
  const streak = calculateStreak(activities, todayKey);
  const todayActivities = sortTodayActivities(
    activities.filter((a) => a.date === date && !a.googleCancelled)
  );

  const openActivities = todayActivities.filter(
    (a) => a.status === 'planejada' || a.status === 'em_foco'
  );
  const doneToday = todayActivities.filter(
    (a) => a.status === 'cumprida'
  );

  const featured = openActivities[0] ?? null;
  const upcoming = openActivities.slice(1);

  return (
    <section aria-labelledby="hoje-heading" className="space-y-4">
      {/* Warm header with visible streak */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-medium text-accent">
            {formatDateFriendly(date, todayKey)}
          </p>
          <h1
            id="hoje-heading"
            className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink"
          >
            {date===todayKey?'Hoje':'Agenda'}
          </h1>
        </div>

        <div className="card-3d flex items-center gap-2.5 rounded-2xl border border-white/10 bg-surface px-3 py-2">
          <Flame className="h-5 w-5 text-[#D7FF3F]" aria-hidden="true" />
          <div>
            <p className="font-mono text-xl font-bold leading-none tabular-nums text-ink">
              {streak} {streak === 1 ? 'dia' : 'dias'}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              sequência cumprida
            </p>
          </div>
        </div>
      </div>

      <Week activities={activities} date={date} select={select}/>
      {/* Gentle offline notice when outside Focus, OR clear confirmation once Airplane Mode turns OFF */}
      {!isOnline ? (
        <div
          role="status"
          className="card-3d-warm flex flex-col gap-3 rounded-2xl border border-[#D7FF3F]/35 bg-[#1e1e1e]/94 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Plane className="mt-0.5 h-5 w-5 shrink-0 text-[#D7FF3F]" />
            <p className="text-[14px] leading-relaxed text-[#f5f2ea]">
              Seu aparelho está <strong>sem conexão</strong>.
              Se ativou o Modo Avião, lembre-se de desativá-lo após o Foco Offline.
            </p>
          </div>
          <button
            type="button"
            disabled={isChecking}
            onClick={() => onRecheckConnectivity()}
            className="btn-3d-soft inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D7FF3F]/35 bg-[#2a2a2a] px-4 text-[14px] font-semibold text-[#D7FF3F] hover:bg-[#333333] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
            {isChecking ? 'Verificando...' : 'Verificar'}
          </button>
        </div>
      ) : (
        lastTransition === 'went-online' && (
          <div
            role="status"
            className="card-3d-featured flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-accent-surface px-4 py-3.5"
          >
            <div className="flex items-center gap-3 text-[14px] font-medium text-accent-soft">
              <Wifi className="h-5 w-5 shrink-0 text-accent" />
              <span>Conexão restabelecida.</span>
            </div>
            <button
              type="button"
              onClick={onClearTransition}
              aria-label="Fechar aviso"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-accent-soft hover:bg-accent/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      )}

      {/* Featured current activity */}
      {featured ? (
        <article className="card-3d-featured rounded-3xl border border-white/10 bg-accent-surface p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-ink-secondary">
            <span className="font-semibold text-accent-soft">
              {featured.status === 'em_foco'
                ? 'Em andamento'
                : 'Atividade do momento'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-ink-secondary">
              <Clock className="h-4 w-4 text-ink-muted" />
              {featured.scheduledTime ? `${featured.scheduledTime} · ` : ''}
              {formatDurationLabel(featured.durationMinutes)}
            </span>
          </div>

          <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold leading-snug text-ink">
            {featured.title} <small className="text-accent text-xs">{featured.online?'Online':'Offline'}</small>
          </h2>

          <div className="mt-5 space-y-3 border-t border-line pt-4 text-[15px]">
            <div>
              <p className="text-[13px] font-medium text-ink-muted">
                Propósito
              </p>
              <p className="mt-0.5 leading-relaxed text-ink">
                {featured.purpose}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-medium text-ink-muted">
                Como desejo finalizar
              </p>
              <p className="mt-0.5 leading-relaxed text-ink-secondary">
                {featured.finishCriteria}
              </p>
            </div>
          </div>

          {featured.elapsedSeconds > 0 && (
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-[13px] text-ink-secondary">
                <span>Progresso salvo</span>
                <span className="font-mono tabular-nums text-accent-soft">
                  {formatClock(featured.elapsedSeconds)} · {featured.reachedPercent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-inset">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${featured.reachedPercent}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onEnterFocus(featured)}
              className="btn-3d inline-flex min-h-[56px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 text-[17px] font-bold text-accent-ink hover:bg-accent-hover"
            >
              <Play className="h-5 w-5 fill-current" />
              {featured.elapsedSeconds > 0 ? 'Retomar' : 'Entrar no Foco'}
            </button>
            <button
              type="button"
              onClick={() => onDeleteActivity(featured)}
              aria-label={`Remover ${featured.title} <small className="text-accent text-xs">{featured.online?'Online':'Offline'}</small>`}
              className="btn-3d-soft inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-line-strong bg-surface-raised px-4 text-[14px] font-medium text-ink-muted hover:text-ink sm:w-[56px] sm:px-0"
            >
              <Trash2 className="h-4 w-4" />
              <span className="sm:hidden">Remover</span>
            </button>
          </div>
          {featured.isExample && (
            <p className="mt-3 text-[13px] text-ink-muted">
              Esta é uma atividade de exemplo. Você pode testá-la ou apagá-la em Ajustes.
            </p>
          )}
        </article>
      ) : (
        <div className="card-3d rounded-3xl border border-line bg-surface px-6 py-10 text-center">
          <p className="font-display text-2xl font-bold text-ink">
            Um espaço calmo esperando por você
          </p>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-ink-muted">
            Decida uma atividade com propósito, defina como quer finalizar e
            reserve um tempo só seu.
          </p>
        </div>
      )}

      {/* Prominent CTA required by user */}
      <button
        type="button"
        onClick={onDefineNew}
        className="btn-3d-soft inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl border border-accent/45 bg-surface px-6 text-[16px] font-bold text-accent-soft hover:bg-accent hover:text-accent-ink"
      >
        <Plus className="h-5 w-5" />
        Definir nova atividade
      </button>

      {/* Upcoming activities today */}
      {upcoming.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="font-display text-lg font-bold text-ink-secondary">
            Próximas do dia
          </h2>
          <div className="space-y-3">
            {upcoming.map((act) => (
              <article
                key={act.id}
                className="card-3d flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-mono tabular-nums text-ink-muted">
                    {act.scheduledTime ? `${act.scheduledTime} · ` : ''}
                    {formatDurationLabel(act.durationMinutes)}
                  </p>
                  <h3 className="mt-1 text-[18px] font-bold text-ink">
                    {act.title}
                  </h3>
                  <p className="mt-1 text-[14px] text-ink-muted line-clamp-2">
                    {act.purpose}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEnterFocus(act)}
                    className="btn-3d-soft inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-accent/15 px-5 text-[15px] font-semibold text-accent-soft hover:bg-accent hover:text-accent-ink whitespace-nowrap sm:flex-none"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {act.elapsedSeconds ? "Retomar" : "Focar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteActivity(act)}
                    aria-label={`Remover ${act.title}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-raised hover:text-ink"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Completed today quiet summary */}
      {doneToday.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="font-display text-lg font-bold text-ink-secondary">
            Concluídas neste dia
          </h2>
          <ul className="space-y-2">
            {doneToday.map((act) => (
              <li
                key={act.id}
                className="card-3d flex items-center justify-between gap-4 rounded-2xl border border-line bg-inset px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                    {act.status === 'cumprida' && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                    )}
                    <span className="truncate">{act.title}</span>
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    {act.status === 'cumprida' ? 'Cumprida' : 'Encerrada com cuidado'} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatClock(act.elapsedSeconds)}
                    </span>{' '}
                    ({act.reachedPercent}%)
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
