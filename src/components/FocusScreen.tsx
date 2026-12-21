import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Heart,
  PauseCircle,
  Plane,
  RefreshCw,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import {
  EMERGENCY_LIMIT_SECONDS,
  type Activity,
  type EmergencyEvent,
  type MilestoneKey,
} from '../types/avitta';
import {
  AIRPLANE_STEP_BY_STEP,
  EMERGENCY_TIMEOUT_MESSAGE,
  computePercent,
  detectNewMilestone,
  formatClock,
  formatDurationLabel,
  pickMilestoneMessage,
} from '../utils/avittaRules';
import { playGentleCallSound, uid } from '../utils/avittaStorage';
import { savePhoto, deletePhoto } from '../utils/proof';

interface FocusScreenProps {
  activity: Activity;
  isOnline: boolean;
  isChecking: boolean;
  soundEnabled: boolean;
  onRecheckConnectivity: () => Promise<boolean>;
  onProgress: (patch: Partial<Activity>) => void;
  onFinishCompleted: (elapsed: number, proofId:string) => boolean;
  onPause:(seconds:number,milestones:MilestoneKey[])=>void;
  onInterrupt: (seconds:number, reason:string, reset?:boolean) => void;
  onFinishAbandoned: (
    elapsedSeconds: number,
    reachedPercent: number,
    feelingNote: string
  ) => void;
  onCloseAfterFinish: () => void;
}

type FocusMode = 'foco' | 'emergencia' | 'desistir' | 'concluida';

export function FocusScreen({
  activity,
  isOnline,
  isChecking,
  soundEnabled,
  onRecheckConnectivity,
  onProgress,
  onFinishCompleted, onInterrupt, onPause,
  onFinishAbandoned,
  onCloseAfterFinish,
}: FocusScreenProps) {
  const [mode, setMode] = useState<FocusMode>('foco');
  const [elapsedSeconds, setElapsedSeconds] = useState(activity.elapsedSeconds);
  const [milestonesShown, setMilestonesShown] = useState<MilestoneKey[]>(
    activity.milestonesShown
  );
  const [activeToast, setActiveToast] = useState<{
    milestone: MilestoneKey;
    text: string;
  } | null>(null);
  const [completionQuote, setCompletionQuote] = useState<string>('');
  const [checkFeedback, setCheckFeedback] = useState<string | null>(null);
  const [finishedOffline, setFinishedOffline] = useState<boolean>(false);
  const prevOnlineRef = useRef<boolean>(isOnline);

  // Emergency state (up to 10 minutes pause)
  const [emergencyElapsed, setEmergencyElapsed] = useState(0);
  const [emergencyStartedAt, setEmergencyStartedAt] = useState<string | null>(
    null
  );
  const [emergencyTimedOut, setEmergencyTimedOut] = useState(false);
  const callPlayedRef = useRef(false);

  // Abandon state ("Como está se sentindo?")
  const [feelingNote, setFeelingNote] = useState('');

  // Auto-hide milestone toast gently (except 100% which stays calm until dismissed/finished)
  useEffect(() => {
    if (!activeToast || activeToast.milestone === 100) return;
    const id = window.setTimeout(() => setActiveToast(null), 7000);
    return () => window.clearTimeout(id);
  }, [activeToast]);

  const percent = Math.floor(elapsedSeconds * 100 / Math.max(60,activity.durationMinutes*60));
  const targetSeconds = Math.max(60, activity.durationMinutes * 60);
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
  const hasStarted = elapsedSeconds > 0;

  const offlineOnly=!activity.online
  const locked=offlineOnly&&isOnline
  useEffect(()=>{
    if(mode!=='foco'||locked)return
    const initial=elapsedSeconds
    const started=Date.now()
    const tick=()=>{
      if(offlineOnly&&navigator.onLine)return
      const time=initial+Math.floor((Date.now()-started)/1000)
      setElapsedSeconds(previous=>Math.min(targetSeconds,Math.max(previous,time)))
    }
    const timer=setInterval(tick,1000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[mode,locked,offlineOnly,targetSeconds])

  // Persist progress periodically and check 25/50/75/100 milestones
  useEffect(() => {
    if (mode !== 'foco'||locked) return;
    const nextMilestone = detectNewMilestone(Math.min(99,percent), milestonesShown);
    if (nextMilestone) {
      const updatedMilestones = [...milestonesShown, nextMilestone];
      setMilestonesShown(updatedMilestones);
      const quote = pickMilestoneMessage(nextMilestone, activity.purpose);
      setActiveToast({ milestone: nextMilestone, text: quote });



      onProgress({
        status: 'em_foco',
        elapsedSeconds,
        reachedPercent: percent,
        milestonesShown: updatedMilestones,
      });
      return;
    }

    if (elapsedSeconds === 1 || (elapsedSeconds > 0 && elapsedSeconds % 5 === 0)) {
      onProgress({
        status: 'em_foco',
        elapsedSeconds,
        reachedPercent: percent,
      });
    }
  }, [
    mode,
    elapsedSeconds,
    percent,
    milestonesShown,
    activity.purpose,

  ]);

  // Emergency 10-minute timer
  useEffect(() => {
    if (mode !== 'emergencia') return;
    const id = window.setInterval(() => {
      setEmergencyElapsed((prev) => {
        const next = prev + 1;
        if (next >= EMERGENCY_LIMIT_SECONDS && !callPlayedRef.current) {
          callPlayedRef.current = true;
          setEmergencyTimedOut(true);
          if (soundEnabled) {
            playGentleCallSound();
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, soundEnabled]);

  const handleStartEmergency = () => {
    setEmergencyElapsed(0);
    setEmergencyStartedAt(new Date().toISOString());
    setEmergencyTimedOut(false);
    callPlayedRef.current = false;
    setMode('emergencia');
  };

  const handleReturnFromEmergency = () => {
    if (emergencyStartedAt) {
      const ev: EmergencyEvent = {
        id: uid('emg'),
        startedAt: emergencyStartedAt,
        endedAt: new Date().toISOString(),
        durationSeconds: emergencyElapsed,
        timedOut: emergencyTimedOut,
      };
      onProgress({
        status: 'em_foco',
        elapsedSeconds,
        reachedPercent: percent,
        emergencies: [...activity.emergencies, ev],
      });
    }
    setEmergencyStartedAt(null);
    setEmergencyElapsed(0);
    setEmergencyTimedOut(false);
    callPlayedRef.current = false;
    onRecheckConnectivity();
    setMode('foco');
  };

  // Clear feedback message once state actually matches expected condition
  useEffect(() => {
    const prev = prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if(offlineOnly && mode !== 'concluida' && !prev && isOnline && elapsedSeconds>0 && !ended.current){
      ended.current=true;
      onInterrupt(elapsedSeconds,'A conexão voltou. A sessão foi interrompida. Seu tempo ficou guardado: retome de onde parou.');
    }
  }, [mode,isOnline,elapsedSeconds,onInterrupt]);
  const ended=useRef(false);
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState('');
  const [photo,setPhoto]=useState<File|null>(null);
  useEffect(()=>{
    if(!offlineOnly||mode==='concluida')return;
    const interrupt=()=>{
      if(!ended.current && elapsedSeconds>0){
        ended.current=true;
        onInterrupt(elapsedSeconds,'A conexão voltou. Seu tempo ficou guardado: retome de onde parou.');
      }
    };
    window.addEventListener('online',interrupt);
    return ()=>window.removeEventListener('online',interrupt);
  },[elapsedSeconds,mode,onInterrupt]);



















  const handleCheckClick = async (expectOffline: boolean) => {
    setCheckFeedback(null);
    const nowOnline = await onRecheckConnectivity();
    if (expectOffline && nowOnline) {
      setCheckFeedback(
        'Ainda há conexão com a internet. Confira se o Modo Avião está ligado e se o Wi-Fi também foi desligado.'
      );
    } else if (!expectOffline && !nowOnline) {
      setCheckFeedback(
        'O aparelho ainda está sem conexão. Após concluir, desligue o Modo Avião se quiser se reconectar.'
      );
    }
  };

  const handleComplete=async()=>{
    if (!photo || busy || ended.current || elapsedSeconds<targetSeconds || (offlineOnly&&navigator.onLine)) return;
    const key=uid('proof');
    setBusy(true);
    try{
      await savePhoto(key,photo);
      if(ended.current || (offlineOnly&&navigator.onLine) || !onFinishCompleted(elapsedSeconds,key)){
        await deletePhoto(key); throw Error();
      }
      ended.current=true;
      setCompletionQuote(pickMilestoneMessage(100,activity.purpose));
      setFinishedOffline(offlineOnly); setCheckFeedback(null); setMode('concluida');
    }catch(error){setFailure('A foto não foi salva. Confira o espaço disponível e tente novamente.')}
    finally{setBusy(false)}
  };
  if (elapsedSeconds>=targetSeconds && mode!=='concluida') return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-auto bg-canvas px-5 py-14">
     <div className="mx-auto max-w-md space-y-5">
      <p className="text-accent font-bold">AVITTA · Tempo alcançado</p>
      <h1 className="font-display text-3xl font-extrabold">Registre o que você fez</h1>
      <p className="break-words">{activity.title}</p>
      <p className="text-ink-muted">A foto fica neste aparelho. {offlineOnly?'Continue sem internet até salvar.':''} Se sair sem comprovar, o tempo volta a zero e a atividade fica pendente.</p>
      <label className="entry block text-center cursor-pointer">{photo?'Trocar foto':'Tirar foto'}
      <input className="sr-only" disabled={busy} type="file" accept="image/*" capture="environment" onChange={e=>{setPhoto(e.target.files?.[0]??null);setFailure('')}}/></label>
      {photo && <p>Foto selecionada</p>}
      {failure && <p role="alert">{failure}</p>}
      <button className="action w-full" disabled={!photo||busy} onClick={handleComplete}>{busy?'Salvando…':'Salvar foto e concluir'}</button>
      <button disabled={busy} className="w-full p-3" onClick={()=>{ended.current=true;onInterrupt(elapsedSeconds,'Sem foto, a atividade continua pendente. O tempo foi zerado.',true)}}>Deixar pendente</button>
     </div>
    </div>
  );









  const handleConfirmAbandon = (e: React.FormEvent) => {
    e.preventDefault();
    onFinishAbandoned(elapsedSeconds, percent, feelingNote.trim());
    onCloseAfterFinish();
  };

  // ---------------- SCREEN: COMPLETED (warm, gentle return) ----------------
  if (mode === 'concluida') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center sand-backdrop px-5 py-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-done-title"
      >
        <div className="card-3d-featured w-full max-w-md rounded-3xl border border-accent/35 bg-accent-surface p-7 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent/18 text-accent-soft">
            <Heart className="h-8 w-8" />
          </div>
          <p className="mt-5 font-mono text-[14px] font-semibold tabular-nums text-accent-soft">
            {formatClock(elapsedSeconds)} · {percent}%
          </p>
          <h1
            id="focus-done-title"
            className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-ink"
          >
            {activity.title}
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-ink">
            {completionQuote}
          </p>

          {offlineOnly && !isOnline ? (
            <div className="card-3d-warm mt-6 rounded-2xl border border-white/10 bg-[#1e1e1e]/94 p-4 text-[14px] leading-relaxed text-[#f5f2ea]">
              <p className="font-semibold text-[#D7FF3F]">
                Aparelho ainda sem conexão
              </p>
              <p className="mt-1">
                Quando quiser, deslize a tela de cima para baixo e toque no
                ícone do avião para voltar ao mundo, renovado.
              </p>
              {checkFeedback && (
                <p className="mt-2 text-[13px] text-[#D7FF3F]">{checkFeedback}</p>
              )}
              <button
                type="button"
                onClick={() => handleCheckClick(false)}
                disabled={isChecking}
                className="btn-3d-soft mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D7FF3F]/40 bg-[#2a2a2a] px-4 text-[14px] font-semibold text-[#D7FF3F] hover:bg-[#333333] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`}
                />
                {isChecking ? 'Verificando...' : 'Já desliguei o Modo Avião'}
              </button>
            </div>
          ) : (
            finishedOffline && (
              <div
                role="status"
                className="card-3d mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-surface p-4 text-[14px] font-semibold text-accent-soft"
              >
                <Wifi className="h-5 w-5 shrink-0 text-accent" />
                Conexão restabelecida.
              </div>
            )
          )}

          <button
            type="button"
            onClick={onCloseAfterFinish}
            className="btn-3d mt-7 inline-flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-accent px-6 text-[17px] font-bold text-accent-ink hover:bg-accent-hover"
          >
            Voltar à agenda
          </button>





        </div>
      </div>
    );
  }

  // ---------------- SCREEN: ABANDON ("Como está se sentindo?") ----------------
  if (mode === 'desistir') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center sand-backdrop px-5 py-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-abandon-title"
      >
        <form
          onSubmit={handleConfirmAbandon}
          className="card-3d w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-7"
        >
          <h1
            id="focus-abandon-title"
            className="font-display text-2xl font-extrabold text-ink"
          >
            Tudo bem parar agora
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-secondary">
            Seu tempo fica guardado e você pode retomar de onde parou. Você esteve aqui por{' '}
            <span className="font-mono tabular-nums text-accent-soft">
              {formatClock(elapsedSeconds)}
            </span>{' '}
            ({percent}%).
          </p>

          <label
            htmlFor="feeling-input"
            className="mt-6 mb-2 block text-[15px] font-semibold text-ink"
          >
            Como está se sentindo?
          </label>
          <p className="mb-2 text-[13px] text-ink-muted">
            Se quiser, escreva em uma frase. É opcional.
          </p>
          <input
            id="feeling-input"
            type="text"
            value={feelingNote}
            onChange={(e) => setFeelingNote(e.target.value)}
            placeholder="Ex.: Estou cansado e preciso descansar um pouco"
            className="card-3d-inset min-h-[52px] w-full rounded-2xl border border-line-strong bg-inset px-4 text-[15px] text-ink placeholder:text-ink-subtle focus:border-accent"
          />

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="submit"
              className="btn-3d min-h-[54px] w-full rounded-2xl bg-accent text-[16px] font-bold text-accent-ink hover:bg-accent-hover"
            >
              Encerrar com carinho
            </button>
            <button
              type="button"
              onClick={() => setMode('foco')}
              className="btn-3d-soft min-h-[48px] w-full rounded-2xl border border-line-strong bg-surface-raised text-[15px] font-medium text-ink-secondary hover:text-ink"
            >
              Continuar na atividade
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ---------------- SCREEN: EMERGENCY PAUSE (up to 10 minutes) ----------------
  if (mode === 'emergencia') {
    const emergencyRemaining = Math.max(
      0,
      EMERGENCY_LIMIT_SECONDS - emergencyElapsed
    );

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center sand-backdrop px-5 py-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-emergency-title"
      >
        <div className="card-3d w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent-soft">
            {emergencyTimedOut ? (
              <Volume2 className="h-7 w-7" />
            ) : (
              <PauseCircle className="h-7 w-7" />
            )}
          </div>

          <p className="mt-4 text-[13px] font-semibold text-accent-soft">
            Pausa de emergência
          </p>

          <h1
            id="focus-emergency-title"
            className="mt-1 font-display text-2xl font-extrabold text-ink"
          >
            {emergencyTimedOut
              ? 'Chamada acolhedora'
              : 'Seu tempo está pausado'}
          </h1>

          <p className="mt-4 font-mono text-5xl font-bold tabular-nums text-accent-soft">
            {formatClock(emergencyRemaining)}
          </p>

          {emergencyTimedOut ? (
            <p
              role="alert"
              className="card-3d-warm mt-5 rounded-2xl border border-[#D7FF3F]/40 bg-[#1e1e1e]/92 p-4 text-[16px] leading-relaxed text-[#f5f2ea]"
            >
              {EMERGENCY_TIMEOUT_MESSAGE}
            </p>
          ) : (
            <p className="mt-4 text-[15px] leading-relaxed text-ink-secondary">
              Se a internet voltar, a sessão será interrompida. Você tem até 10
              minutos sem nenhum aviso.
            </p>
          )}

          <button
            type="button"
            onClick={handleReturnFromEmergency}
            className="btn-3d mt-7 min-h-[56px] w-full rounded-2xl bg-accent px-6 text-[16px] font-bold text-accent-ink hover:bg-accent-hover"
          >
            Voltar para a atividade
          </button>
        </div>
      </div>
    );
  }

  // ---------------- SCREEN: FULL-SCREEN FOCUS (no menu, no distractions) ----------------
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between sand-backdrop px-5 py-7 sm:px-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Foco: ${activity.title}`}
      data-locked={locked ? 'true' : 'false'}
    >
      {/* Gentle floating milestone encouragement (25%, 50%, 75%, 100%) */}
      <div className="mx-auto w-full max-w-xl shrink-0">
        <p className="text-center text-sm font-bold text-accent mb-2">Foco {offlineOnly?'Offline':'Online'}</p>
        {activeToast && (
          <div
            role="status"
            aria-live="polite"
            className="card-3d-featured flex items-start justify-between gap-3 rounded-2xl border border-accent/40 bg-accent-surface px-4 py-3.5 transition-opacity"
          >
            <div>
              <p className="font-mono text-[12px] font-bold tabular-nums text-accent-soft">
                Marco de {activeToast.milestone}%
              </p>
              <p className="mt-0.5 text-[15px] leading-relaxed text-ink">
                {activeToast.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label="Fechar mensagem"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Essential center only: Name, Purpose, Timer, Progress bar, Finish criterion */}
      <div className="mx-auto my-4 shrink-0 flex w-full max-w-xl flex-col items-center text-center">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-ink">
          {activity.title}
        </h1>

        <p className="mt-3 max-w-lg text-[17px] leading-relaxed text-ink-secondary">
          {activity.purpose}
        </p>

        {/* Stopwatch */}
        <div className="focus-dial" style={{backgroundImage:"conic-gradient(#D7FF3F "+percent+"%, #282c32 0)"}}>
          <p
            aria-label="Cronômetro"
            className={`font-mono text-6xl sm:text-7xl font-bold tracking-tight tabular-nums ${
              locked ? 'text-ink-subtle' : 'text-accent-soft'
            }`}
          >
            {formatClock(elapsedSeconds)}
          </p>
          <p className="mt-2 font-mono text-[14px] tabular-nums text-ink-muted">
            {percent}% · {formatClock(remainingSeconds)} restantes
          </p>
        </div>

        {/* Clean sage progress bar with subtle 25/50/75 ticks */}
        <div className="relative mt-6 h-3 w-full overflow-hidden rounded-full bg-[#D7FF3F]/16">
          <div
            className="h-full rounded-full bg-accent transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/4 w-px bg-canvas/70"
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 w-px bg-canvas/70"
          />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-3/4 w-px bg-canvas/70"
          />
        </div>

        {/* Finish criterion */}
        <div className="card-3d mt-8 w-full rounded-2xl border border-white/10 bg-surface px-5 py-4 text-left">
          <p className="text-[12px] font-medium text-ink-muted">
            Como desejo finalizar
          </p>
          <p className="mt-1 text-[16px] leading-relaxed text-ink">
            {activity.finishCriteria}
          </p>
        </div>

        {/* Airplane Mode LOCK gate — blocks starting or continuing while online */}
        {locked && (
          <div
            role="alert"
            className="card-3d-warm mt-7 w-full rounded-2xl border border-white/10 bg-[#1e1e1e]/94 p-5 text-left"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D7FF3F] text-[#111111]">
                <Plane className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[16px] font-bold text-[#D7FF3F]">
                  {hasStarted
                    ? 'Atividade pausada — ative o Modo Avião para continuar'
                    : 'Ligue o Modo Avião para começar'}
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#f5f2ea]">
                  {AIRPLANE_STEP_BY_STEP}
                </p>
                {checkFeedback && (
                  <p className="mt-2 text-[13px] font-medium text-[#D7FF3F]">
                    {checkFeedback}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCheckClick(true)}
              disabled={isChecking}
              className="btn-3d mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-bold text-accent-ink hover:bg-accent-hover disabled:opacity-70"
            >
              <RefreshCw
                className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`}
              />
              {isChecking ? 'Verificando conexão...' : 'Já ativei o Modo Avião'}
            </button>
          </div>
        )}












      </div>

      {/* Discreet footer controls: Emergência, Concluir (when < 100% & offline), Desistir */}
      <div className="mx-auto flex w-full shrink-0 max-w-xl flex-col gap-3 pb-safe">









        <button type="button" className="btn-3d-soft p-3 rounded-2xl text-accent mt-4" onClick={()=>{
          if(ended.current)return
          ended.current=true
          onPause(elapsedSeconds,milestonesShown)
        }}>{elapsedSeconds?'Pausar e continuar depois':'Voltar à agenda'}</button>
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={handleStartEmergency}
            className="min-h-[44px] px-3 text-[14px] font-medium text-ink-muted transition-colors hover:text-accent-soft"
          >
            Emergência
          </button>
          <span aria-hidden="true" className="text-line-strong">
            ·
          </span>
          <button
            type="button"
            onClick={() => setMode('desistir')}
            className="min-h-[44px] px-3 text-[14px] font-medium text-ink-muted transition-colors hover:text-ink"
          >
            Desistir
          </button>
        </div>
      </div>
    </div>
  );
}
