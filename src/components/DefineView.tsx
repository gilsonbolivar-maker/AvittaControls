import { useState } from 'react';
import { CalendarPlus, Lock, Play } from 'lucide-react';
import { DURATION_PRESETS, type Activity } from '../types/avitta';
import { canStartActivity, getDateKey } from '../utils/avittaRules';
import { uid } from '../utils/avittaStorage';

interface DefineViewProps {
  initialDate:string;
  onCreateAndFocus: (activity: Activity) => void;
  onCreateAndSave: (activity: Activity) => void;
}

export function DefineView({
  initialDate,
  onCreateAndFocus,
  onCreateAndSave,
}: DefineViewProps) {
  const [date,setDate]=useState(initialDate)
  const [online,setOnline]=useState(false)
  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');
  const [finishCriteria, setFinishCriteria] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [customDuration, setCustomDuration] = useState<string>('');
  const [scheduledTime, setScheduledTime] = useState<string>('');

  const effectiveDuration = customDuration
    ? Math.max(0, Number(customDuration))
    : durationMinutes;

  const isValid = canStartActivity({
    title,
    purpose,
    finishCriteria,
    durationMinutes: effectiveDuration,
  });

  const missingLabels: string[] = [];
  if (!title.trim()) missingLabels.push('a atividade');
  if (!purpose.trim()) missingLabels.push('o propósito');
  if (!finishCriteria.trim()) missingLabels.push('como deseja finalizar');
  if (!Number.isFinite(effectiveDuration) || effectiveDuration < 1) {
    missingLabels.push('uma duração válida');
  }

  const buildActivity = (): Activity => ({
    id: uid('act'),
    title: title.trim(),
    purpose: purpose.trim(),
    finishCriteria: finishCriteria.trim(),
    durationMinutes: Math.max(1, Math.min(360, Math.round(effectiveDuration))),
    scheduledTime: scheduledTime || undefined,
    date,online,
    status: 'planejada',
    elapsedSeconds: 0,
    reachedPercent: 0,
    milestonesShown: [],
    emergencies: [],
    createdAt: new Date().toISOString(),
    isExample: false,
  });

  const resetForm = () => {
    setTitle('');
    setPurpose('');
    setFinishCriteria('');
    setDurationMinutes(25);
    setCustomDuration('');
    setScheduledTime('');
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || !date || date<getDateKey()) return;
    const act = buildActivity();
    resetForm();
    if(date===getDateKey())onCreateAndFocus(act);else onCreateAndSave(act);
  };

  const handleSave = () => {
    if (!isValid || !date || date<getDateKey()) return;
    const act = buildActivity();
    resetForm();
    onCreateAndSave(act);
  };

  return (
    <section aria-labelledby="definir-heading">
      <div className="mb-6">
        <p className="text-[14px] font-medium text-accent">
          Espaço de decisão
        </p>
        <h1
          id="definir-heading"
          className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink"
        >
          Definir
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          Preencha os três pontos com calma. Quando estiver claro, é hora de agir.
        </p>
      </div>

      <form onSubmit={handleStart} className="space-y-5">
        <div className="card-3d rounded-3xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          {/* Mandatory Field 1 */}
          <div>
            <label
              htmlFor="def-title"
              className="mb-2 block text-[15px] font-bold text-ink"
            >
              Qual atividade vou executar <span className="text-accent">*</span>
            </label>
            <input
              id="def-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Ler meu livro em silêncio"
              className="card-3d-inset min-h-[54px] w-full rounded-2xl border border-line-strong bg-inset px-4 text-[16px] text-ink placeholder:text-ink-subtle focus:border-accent"
            />
          </div>

          {/* Mandatory Field 2 */}
          <div>
            <label
              htmlFor="def-purpose"
              className="mb-2 block text-[15px] font-bold text-ink"
            >
              Qual o propósito <span className="text-accent">*</span>
            </label>
            <p className="mb-2 text-[13px] text-ink-muted">
              Por que isso importa para você? Esse texto vai te acompanhar no Foco.
            </p>
            <textarea
              id="def-purpose"
              required
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Ex.: Cuidar da minha mente e desacelerar depois de um dia cheio"
              className="card-3d-inset w-full resize-none rounded-2xl border border-line-strong bg-inset px-4 py-3.5 text-[16px] leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent"
            />
          </div>

          {/* Mandatory Field 3 */}
          <div>
            <label
              htmlFor="def-criteria"
              className="mb-2 block text-[15px] font-bold text-ink"
            >
              Como desejo finalizar <span className="text-accent">*</span>
            </label>
            <p className="mb-2 text-[13px] text-ink-muted">
              Como você vai saber que terminou bem?
            </p>
            <input
              id="def-criteria"
              type="text"
              required
              value={finishCriteria}
              onChange={(e) => setFinishCriteria(e.target.value)}
              placeholder="Ex.: Concluir um capítulo e fechar o livro com tranquilidade"
              className="card-3d-inset min-h-[54px] w-full rounded-2xl border border-line-strong bg-inset px-4 text-[16px] text-ink placeholder:text-ink-subtle focus:border-accent"
            />
          </div>
        </div>

        {/* Duration & optional schedule */}
        <div className="card-3d rounded-3xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div>
            <span className="mb-2.5 block text-[15px] font-bold text-ink">
              Duração definida
            </span>
            <div className="grid grid-cols-4 gap-2">
              {DURATION_PRESETS.map((preset) => {
                const selected = !customDuration && durationMinutes === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setCustomDuration('');
                      setDurationMinutes(preset);
                    }}
                    aria-pressed={selected}
                    className={`min-h-[52px] rounded-2xl border font-mono text-[15px] font-bold tabular-nums ${
                      selected
                        ? 'btn-3d border-accent bg-accent text-accent-ink'
                        : 'btn-3d-soft border-line-strong bg-inset text-ink-secondary hover:border-accent/55 hover:text-ink'
                    }`}
                  >
                    {preset} min
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="def-custom-duration"
                  className="mb-1.5 block text-[13px] font-medium text-ink-muted"
                >
                  Ou tempo personalizado (minutos)
                </label>
                <input
                  id="def-custom-duration"
                  type="number"
                  min={1}
                  max={360}
                  value={customDuration}
                  onChange={(e) => setCustomDuration(e.target.value)}
                  placeholder="Ex.: 45"
                  className="card-3d-inset min-h-[48px] w-full rounded-xl border border-line-strong bg-inset px-4 font-mono text-[15px] tabular-nums text-ink placeholder:text-ink-subtle focus:border-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="def-time"
                  className="mb-1.5 block text-[13px] font-medium text-ink-muted"
                >
                  Horário (opcional)
                </label>
                <input
                  id="def-time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="card-3d-inset min-h-[48px] w-full rounded-xl border border-line-strong bg-inset px-4 font-mono text-[15px] text-ink focus:border-accent"
                />
              </div>
            </div>
          </div>
        </div>

        <fieldset className="card-3d p-5 rounded-2xl space-y-3">
          <label className="block">Dia da atividade<input type="date" className="entry" value={date} required min={getDateKey()} onChange={e=>setDate(e.target.value)}/></label>
          <p>Vai precisar de internet?</p>
          <div className="grid grid-cols-2 gap-2">{[false,true].map(value=><button key={String(value)} type="button" aria-pressed={online===value} className="mode14" onClick={()=>setOnline(value)}>{value?'Sim, Online':'Não, Offline'}</button>)}</div>
          <p className="text-sm text-ink-muted">{online?'Pode usar a internet. Mantenha o AVITTA aberto e volte para salvar a foto.':'Ligue o Modo Avião e desligue o Wi-Fi antes de começar. Se a conexão voltar, o tempo será zerado.'}</p>
        </fieldset>
        {/* Gentle helper showing what is missing when locked */}
        {!isValid && (
          <p className="card-3d-inset flex items-center gap-2 rounded-2xl border border-line bg-inset px-4 py-3 text-[14px] text-ink-secondary">
            <Lock className="h-4 w-4 shrink-0 text-accent" />
            <span>
              Para liberar o início, preencha:{' '}
              <strong className="text-ink">{missingLabels.join(', ')}</strong>.
            </span>
          </p>
        )}

        <div className="flex flex-col gap-3">
          <button
            type="submit" hidden={date!==getDateKey()}
            disabled={!isValid||!date||date<getDateKey()}
            className="btn-3d inline-flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 text-[17px] font-bold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-ink-muted"
          >
            <Play className="h-5 w-5 fill-current" />
            Começar agora no Foco
          </button>

          <button
            type="button"
            disabled={!isValid||!date||date<getDateKey()}
            onClick={handleSave}
            className="btn-3d-soft inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-line-strong bg-surface px-6 text-[15px] font-semibold text-ink-secondary hover:bg-surface-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CalendarPlus className="h-4 w-4" />
            Salvar na agenda
          </button>
        </div>
      </form>
    </section>
  );
}
