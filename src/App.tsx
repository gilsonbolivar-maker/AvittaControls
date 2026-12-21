import {Alerts} from './components/Alerts'
import {Discipline,Evolution} from './components/Week'
import {getDateKey} from './utils/avittaRules'
import {visibleFor} from './utils/googleAgenda'
import {activeOwner,GoogleAgenda} from "./components/GoogleAgenda";
import {Registration,ProfileEditor,type Profile} from './components/Access'
import {PlansDialog} from './components/PlansDialog'
import {importAgenda} from './utils/agenda'
import {uid} from './utils/avittaStorage'
import {clearPhotos,deletePhoto} from './utils/proof'
import { useCallback, useEffect, useState } from 'react';
import type { Activity, AppData, AppSettings, AppView } from './types/avitta';
import { stripExampleActivities } from './utils/avittaRules';
import { loadAvittaData, saveAvittaData } from './utils/avittaStorage';
import { useConnectivity } from './hooks/useConnectivity';
import { BottomNav } from './components/BottomNav';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TodayView } from './components/TodayView';
import { DefineView } from './components/DefineView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { FocusScreen } from './components/FocusScreen';

type ConfirmState =
  | null
  | { kind: 'clear-example' }
  | { kind: 'clear-all' }
  | { kind: 'delete'; activity: Activity };

export default function App() {
  const [profile,setProfile]=useState<Profile|null>(()=>JSON.parse(localStorage.getItem('avitta-profile')||'null'))
  const [data, setData] = useState<AppData>(() => {
    const saved=loadAvittaData();
    return {...saved,activities:saved.activities.flatMap((a):Activity[]=>a.status==='em_foco'?
      [{...a,status:'planejada',elapsedSeconds:0,reachedPercent:0,milestonesShown:[],emergencies:[]},
       {...a,id:uid(),status:'interrompida',finishedAt:new Date().toISOString()}]:[a])}
  });
  const [selected,setSelected]=useState('')
  const day=selected||getDateKey()
  function navigate(view:AppView){
    if(view==='hoje')setSelected('')
    setActiveView(view)
    window.scrollTo(0,0)
  }
  function showDay(date:string){
    navigate('hoje')
    setSelected(date===getDateKey()?'':date)
  }
  const [notice,setNotice]=useState('')
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(id)},[])
  const [activeView, setActiveView] = useState<AppView>('hoje');
  const [focusActivityId, setFocusActivityId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [plansOpen,setPlansOpen]=useState(false);

  const connectivity = useConnectivity();

  useEffect(() => {
    if(!saveAvittaData(data))setNotice('Sem espaço para salvar. Seus últimos registros podem não persistir.');
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const [owner,setOwner]=useState(activeOwner);
  const visible=visibleFor(data.activities,owner);
  const hasExample = data.activities.some((a) => a.isExample);
  const focusActivity =
    focusActivityId
      ? visible.find((a) => a.id === focusActivityId) ?? null
      : null;

  const updateActivity = useCallback((id: string, patch: Partial<Activity>) => {
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === id ? { ...a, ...patch } : a
      ),
    }));
  }, []);

  const handleCreateAndFocus = useCallback((activity: Activity) => {
    setData((prev) => ({
      ...prev,
      activities: [activity, ...prev.activities],
    }));
    setFocusActivityId(activity.id);
  }, []);

  const handleCreateAndSave = useCallback((activity: Activity) => {
    setData((prev) => ({
      ...prev,
      activities: [activity, ...prev.activities],
    }));
    showDay(activity.date);
    setToast('Atividade salva.');
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const handleConfirm = useCallback(() => {
    if (!confirmState) return;
    if (confirmState.kind === 'clear-example') {
      data.activities.filter(a=>a.isExample && a.proofId).forEach(a=>void deletePhoto(a.proofId!));
      setData((prev) => ({
        ...prev,
        activities: stripExampleActivities(prev.activities),
      }));
      setToast('Exemplo removido. Bom recomeço.');
    } else if (confirmState.kind === 'clear-all') {
      void clearPhotos().catch(()=>setNotice('Não foi possível apagar as fotos.'));
      setData((prev) => ({
        ...prev,
        activities: [],
      }));
      setToast('Todos os registros foram apagados.');
    } else if (confirmState.kind === 'delete') {
      if(confirmState.activity.proofId) void deletePhoto(confirmState.activity.proofId);
      setData((prev) => ({
        ...prev,
        activities: prev.activities.filter(
          (a) => a.id !== confirmState.activity.id
        ),
      }));
      setToast('Atividade removida.');
    }
    setConfirmState(null);
  }, [confirmState,data]);
  if(!profile)return <Registration onSave={setProfile}/>;
  const trialHours=Math.ceil((profile.started+48*3600000-now)/3600000)


  return (
    <div className="relative min-h-screen text-ink">
      {/* Dedicated fixed background texture layer (avoids negative z-index behind body bg) */}
      <div
        aria-hidden="true"
        className="sand-backdrop fixed inset-0 z-0 pointer-events-none"
      />

      {/* Calm minimal header */}
      <header className="relative z-40 border-b border-[#333333]/70 bg-[#161616]/68 backdrop-blur-sm">
        <div className="mx-auto flex min-h-14 flex-wrap gap-x-2 py-2 max-w-2xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg"
            />
            <span className="font-display text-[19px] font-extrabold tracking-tight text-ink">
              AVITTA
            </span>
            <span className="whitespace-nowrap rounded-full bg-accent-surface px-2 py-1 text-sm font-semibold text-accent">
              Versão {__APP_VERSION__}
            </span>
          </div>
          <span className="hidden md:block text-[13px] font-medium text-ink-muted">
            Sua decisão. Sua ação.
          </span>
          <Alerts activities={visible} focus={!!focusActivityId} go={showDay}/>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-6 pb-32 sm:px-6 sm:pt-8">
        {activeView==='hoje'&&<p className="mb-3 break-words text-sm text-ink-muted">Olá, {profile.name}!</p>}
        <GoogleAgenda onOwner={setOwner} data={data} save={setData} active={!focusActivityId} online={connectivity.isOnline} settings={activeView==='ajustes'} hidden={activeView!=='hoje' && activeView!=='ajustes'}/>
        {activeView==='ajustes'&&<div className="card-3d p-5 mb-5 rounded-3xl space-y-3">
          <h2 className="text-lg font-bold">Seu acesso</h2>
          <p className="text-sm">{trialHours>0?'Teste grátis · '+trialHours+' h restantes':'Seu teste terminou. Acesso liberado durante a avaliação, sem cobrança.'}</p>
          <button type="button" className="action" onClick={()=>setPlansOpen(true)}>Ver planos</button>
          <ProfileEditor profile={profile} onSave={setProfile}/>
          <h2 className="text-lg font-bold">Sua agenda</h2>
          {!import.meta.env.VITE_CALENDAR_API && <p className="text-sm text-ink-muted">A conexão automática com o Google Agenda ainda está em preparação. Por enquanto, escolha um arquivo da sua agenda para importar os compromissos.</p>}
          <p className="text-sm text-ink-muted">Inclua de uma vez os próximos compromissos do arquivo .ics. Séries diárias e semanais entram pelos próximos 90 dias. Repetidos são ignorados. A importação por arquivo não sincroniza alterações.</p>
          <label className="action inline-block cursor-pointer">Importar agenda .ics<input className="sr-only" type="file" accept=".ics,text/calendar" onChange={async e=>{
            const f=e.target.files?.[0]; e.target.value=''; if(!f)return;
            try{
              const {added,repeated,unsupported}=importAgenda(await f.text(),visible)
              const next={...data,activities:[...added,...data.activities]}
              if(!saveAvittaData(next))throw Error('Espaço insuficiente. Nada foi importado.')
              setData(next);setNotice(added.length+' incluídos · '+repeated+' repetidos · '+unsupported+' incompatíveis.')
            }catch(err){setNotice(err instanceof Error?err.message:'Não foi possível importar.')}
          }}/></label>
        </div>}
        {notice&&<button role="status" className="mb-4 text-left text-accent" onClick={()=>setNotice('')}>{notice} ×</button>}
        {toast && (
          <div
            role="status"
            className="card-3d-featured mb-5 rounded-2xl border border-accent/35 bg-accent-surface px-4 py-3 text-[14px] font-medium text-accent-soft"
          >
            {toast}
          </div>
        )}

        {activeView === 'hoje' && (
          <TodayView date={day} select={showDay}
            activities={visible}
            isOnline={connectivity.isOnline}
            isChecking={connectivity.isChecking}
            lastTransition={connectivity.lastTransition}
            onClearTransition={connectivity.clearTransition}
            onRecheckConnectivity={connectivity.recheck}
            onEnterFocus={(act) => setFocusActivityId(act.id)}
            onDefineNew={() => navigate('definir')}
            onDeleteActivity={(act) =>
              setConfirmState({ kind: 'delete', activity: act })
            }
          />
        )}

        {activeView === 'definir' && (
          <DefineView initialDate={day<getDateKey()?getDateKey():day}
            onCreateAndFocus={handleCreateAndFocus}
            onCreateAndSave={handleCreateAndSave}
          />
        )}

        {activeView==='disciplina'&&<Discipline change={a=>updateActivity(a.id,{online:!a.online})} activities={visible} start={a=>setFocusActivityId(a.id)} create={()=>navigate('definir')}/>}
        {activeView==='evolucao'&&<Evolution activities={visible}/>}
        {activeView === 'historico' && (
          <HistoryView activities={visible} />
        )}

        {activeView === 'ajustes' && (
          <SettingsView
            settings={data.settings}
            hasExample={hasExample}
            isOnline={connectivity.isOnline}
            isChecking={connectivity.isChecking}
            onRecheckConnectivity={connectivity.recheck}
            onUpdateSettings={handleUpdateSettings}
            onRequestClearExample={() =>
              setConfirmState({ kind: 'clear-example' })
            }
            onRequestClearAll={() => setConfirmState({ kind: 'clear-all' })}
          />
        )}
      </main>

      {/* Bottom navigation bar (mobile-first and desktop centered) */}
      <BottomNav activeView={activeView} onSelect={navigate} />
      <PlansDialog open={plansOpen} trialHours={trialHours} onClose={()=>setPlansOpen(false)}/>

      {/* Full-screen distraction-free Focus screen */}
      {focusActivity && (
        <FocusScreen
          activity={focusActivity}
          isOnline={connectivity.isOnline}
          isChecking={connectivity.isChecking}
          soundEnabled={data.settings.soundEnabled}
          onRecheckConnectivity={connectivity.recheck}
          onProgress={(patch) => updateActivity(focusActivity.id, patch)}
          onPause={(elapsed,milestones)=>{
            updateActivity(focusActivity.id,{status:'planejada',elapsedSeconds:elapsed,reachedPercent:Math.floor(elapsed*100/(focusActivity.durationMinutes*60)),milestonesShown:milestones})
            setFocusActivityId(null);showDay(focusActivity.date);setToast('Tempo salvo. Retome quando quiser.')
          }}
          onInterrupt={(elapsed,reason,reset)=>{
            const reached=Math.min(99,Math.floor(elapsed*100/(focusActivity.durationMinutes*60)))
            const attempt:Activity={...focusActivity,id:uid(),status:'interrompida',finishedAt:new Date().toISOString(),elapsedSeconds:elapsed,reachedPercent:reached}
            // Retomada: guarda o tempo já cumprido na atividade pendente (exceto quando pedido para zerar).
            setData(prev=>({...prev,activities:[attempt,...prev.activities.map((a):Activity=>a.id!==focusActivity.id?a:reset?{...a,status:'planejada',elapsedSeconds:0,reachedPercent:0,milestonesShown:[],emergencies:[]}:{...a,status:'planejada',elapsedSeconds:elapsed,reachedPercent:reached,emergencies:[]})]}))
            setFocusActivityId(null);showDay(focusActivity.date);setToast(reason)
          }}
          onFinishCompleted={(elapsedSeconds,proofId) => {
            if(!proofId || (!focusActivity.online && navigator.onLine) || elapsedSeconds<focusActivity.durationMinutes*60)return false
            const next={...data,activities:data.activities.map((a):Activity=>a.id!==focusActivity.id?a:{...a,status:'cumprida',elapsedSeconds,proofId,reachedPercent:100,milestonesShown:[25,50,75,100],finishedAt:new Date().toISOString()})}
            if(!saveAvittaData(next)) return false
            setData(next);return true
          }}
          onFinishAbandoned={(elapsedSeconds,reachedPercent,feelingNote)=>{
            const attempt:Activity={...focusActivity,id:uid(),status:'desistida',elapsedSeconds,reachedPercent,feelingNote,finishedAt:new Date().toISOString()}
            // Retomada: a atividade volta a pendente com o tempo já cumprido guardado.
            setData(prev=>({...prev,activities:[attempt,...prev.activities.map((a):Activity=>a.id!==focusActivity.id?a:{...a,status:'planejada',elapsedSeconds,reachedPercent:Math.min(99,reachedPercent),emergencies:[]})]}))
            setToast('Atividade pendente. Seu tempo ficou guardado: retome de onde parou quando quiser.')
          }}
          onCloseAfterFinish={() => {
            setFocusActivityId(null);
            showDay(focusActivity.date);
          }}
        />
      )}

      {/* Accessible confirmation dialog */}
      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.kind === 'clear-example'
            ? 'Apagar a atividade de exemplo?'
            : confirmState?.kind === 'clear-all'
              ? 'Apagar todos os registros deste navegador, inclusive de agendas desconectadas?'
              : 'Remover atividade?'
        }
        description={
          confirmState?.kind === 'clear-example'
            ? 'Apenas o exemplo inicial será removido. Você poderá começar do zero com calma.'
            : confirmState?.kind === 'clear-all'
              ? 'Suas atividades, comprovantes e histórico serão apagados. O perfil será mantido.'
              : confirmState?.kind === 'delete'
                ? `Deseja remover "${confirmState.activity.title}"?`
                : ''
        }
        confirmLabel={
          confirmState?.kind === 'clear-example'
            ? 'Apagar exemplo'
            : confirmState?.kind === 'clear-all'
              ? 'Apagar tudo'
              : 'Remover'
        }
        destructive={confirmState?.kind === 'clear-all'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
