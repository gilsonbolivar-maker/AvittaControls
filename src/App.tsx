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
  const [data, setData] = useState<AppData>(() => loadAvittaData());
  const [activeView, setActiveView] = useState<AppView>('hoje');
  const [focusActivityId, setFocusActivityId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toast, setToast] = useState<string | null>(null);

  const connectivity = useConnectivity();

  useEffect(() => {
    saveAvittaData(data);
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const hasExample = data.activities.some((a) => a.isExample);
  const focusActivity =
    focusActivityId
      ? data.activities.find((a) => a.id === focusActivityId) ?? null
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
    setActiveView('hoje');
    setToast('Atividade salva em Hoje.');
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
      setData((prev) => ({
        ...prev,
        activities: stripExampleActivities(prev.activities),
      }));
      setToast('Exemplo removido. Bom recomeço.');
    } else if (confirmState.kind === 'clear-all') {
      setData((prev) => ({
        ...prev,
        activities: [],
      }));
      setToast('Todos os registros foram apagados.');
    } else if (confirmState.kind === 'delete') {
      setData((prev) => ({
        ...prev,
        activities: prev.activities.filter(
          (a) => a.id !== confirmState.activity.id
        ),
      }));
      setToast('Atividade removida.');
    }
    setConfirmState(null);
  }, [confirmState]);

  return (
    <div className="relative min-h-screen text-ink">
      {/* Dedicated fixed background texture layer (avoids negative z-index behind body bg) */}
      <div
        aria-hidden="true"
        className="sand-backdrop fixed inset-0 z-0 pointer-events-none"
      />

      {/* Calm minimal header */}
      <header className="relative z-10 border-b border-[#CBCCC7]/70 bg-[#F6F6F3]/68 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg"
            />
            <span className="font-display text-[19px] font-extrabold tracking-tight text-ink">
              AvittaControl
            </span>
            <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
              v{__APP_VERSION__}
            </span>
          </div>
          <span className="text-[13px] font-medium text-ink-muted">
            Sua decisão. Sua ação.
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-6 pb-32 sm:px-6 sm:pt-8">
        {toast && (
          <div
            role="status"
            className="card-3d-featured mb-5 rounded-2xl border border-accent/35 bg-accent-surface px-4 py-3 text-[14px] font-medium text-accent-soft"
          >
            {toast}
          </div>
        )}

        {activeView === 'hoje' && (
          <TodayView
            activities={data.activities}
            isOnline={connectivity.isOnline}
            isChecking={connectivity.isChecking}
            lastTransition={connectivity.lastTransition}
            onClearTransition={connectivity.clearTransition}
            onRecheckConnectivity={connectivity.recheck}
            onEnterFocus={(act) => setFocusActivityId(act.id)}
            onDefineNew={() => setActiveView('definir')}
            onDeleteActivity={(act) =>
              setConfirmState({ kind: 'delete', activity: act })
            }
          />
        )}

        {activeView === 'definir' && (
          <DefineView
            onCreateAndFocus={handleCreateAndFocus}
            onCreateAndSave={handleCreateAndSave}
          />
        )}

        {activeView === 'historico' && (
          <HistoryView activities={data.activities} />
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
      <BottomNav activeView={activeView} onSelect={setActiveView} />

      {/* Full-screen distraction-free Focus screen */}
      {focusActivity && (
        <FocusScreen
          activity={focusActivity}
          isOnline={connectivity.isOnline}
          isChecking={connectivity.isChecking}
          soundEnabled={data.settings.soundEnabled}
          onRecheckConnectivity={connectivity.recheck}
          onProgress={(patch) => updateActivity(focusActivity.id, patch)}
          onFinishCompleted={(elapsedSeconds, reachedPercent) =>
            updateActivity(focusActivity.id, {
              status: 'cumprida',
              elapsedSeconds,
              reachedPercent,
              finishedAt: new Date().toISOString(),
            })
          }
          onFinishAbandoned={(elapsedSeconds, reachedPercent, feelingNote) =>
            updateActivity(focusActivity.id, {
              status: 'desistida',
              elapsedSeconds,
              reachedPercent,
              feelingNote: feelingNote || undefined,
              finishedAt: new Date().toISOString(),
            })
          }
          onCloseAfterFinish={() => {
            setFocusActivityId(null);
            setActiveView('hoje');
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
              ? 'Apagar todos os registros?'
              : 'Remover atividade?'
        }
        description={
          confirmState?.kind === 'clear-example'
            ? 'Apenas o exemplo inicial será removido. Você poderá começar do zero com calma.'
            : confirmState?.kind === 'clear-all'
              ? 'Suas atividades e histórico salvos neste aparelho serão apagados.'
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
