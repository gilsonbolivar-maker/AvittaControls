import { useState } from 'react';
import {
  Eraser,
  Plane,
  RefreshCw,
  Smartphone,
  Trash2,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import type { AppSettings } from '../types/avitta';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandPill } from './BrandPill';

interface SettingsViewProps {
  settings: AppSettings;
  hasExample: boolean;
  isOnline: boolean;
  isChecking: boolean;
  onRecheckConnectivity: () => Promise<boolean>;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onRequestClearExample: () => void;
  onRequestClearAll: () => void;
}

export function SettingsView({
  settings,
  hasExample,
  isOnline,
  isChecking,
  onRecheckConnectivity,
  onUpdateSettings,
  onRequestClearExample,
  onRequestClearAll,
}: SettingsViewProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);

  const handleManualCheck = async () => {
    setCheckMsg(null);
    const online = await onRecheckConnectivity();
    setCheckMsg(
      online
        ? 'Internet ativa neste aparelho (Modo Avião desligado ou Wi-Fi ligado).'
        : 'Sem conexão detectada.'
    );
  };

  return (
    <section aria-labelledby="ajustes-heading" className="space-y-6">
      <div>
        <h1
          id="ajustes-heading"
          className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink"
        >
          Ajustes
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          Preferências simples e controle total dos seus dados neste aparelho.
        </p>
      </div>

      {/* Airplane Mode status */}
      <div className="card-3d rounded-3xl border border-white/10 bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                isOnline
                  ? 'bg-surface-raised text-ink-secondary'
                  : 'bg-accent text-accent-ink'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-5 w-5" />
              ) : (
                <Plane className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                {isOnline
                  ? 'Internet ativa neste aparelho'
                  : 'Sem conexão com a internet'}
              </h2>
              <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">
                {isOnline
                  ? 'Modo Avião desligado ou Wi-Fi conectado. Para iniciar o Foco Offline, ative o Modo Avião (e desligue o Wi-Fi se continuar ligado).'
                  : 'Aparelho offline — ideal para focar. Fora do Foco, desative o Modo Avião quando quiser voltar a receber ligações e mensagens.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isChecking}
            onClick={handleManualCheck}
            className="btn-3d-soft inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-raised px-4 text-[14px] font-semibold text-ink hover:bg-line disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
            {isChecking ? 'Verificando...' : 'Verificar'}
          </button>
        </div>
        {checkMsg && (
          <p className="mt-3 border-t border-line pt-3 text-[13px] font-medium text-accent-soft">
            {checkMsg}
          </p>
        )}
      </div>

      {/* Gentle audio */}
      <div className="card-3d rounded-3xl border border-line bg-surface p-5">
        <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Volume2 className="h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="text-[16px] font-bold text-ink">
                Aviso sonoro acolhedor
              </p>
              <p className="text-[13px] text-ink-muted">
                Toca um som suave se o tempo de emergência de 10 minutos terminar.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) =>
              onUpdateSettings({ soundEnabled: e.target.checked })
            }
            className="h-6 w-6 accent-[#D7FF3F]"
          />
        </label>
      </div>

      {/* PWA Install */}
      {!isInstalled && (
        <div className="card-3d rounded-3xl border border-line bg-surface p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div>
                <h2 className="text-[16px] font-bold text-ink">
                  Instalar no aparelho
                </h2>
                <p className="mt-0.5 text-[14px] text-ink-muted">
                  Abra em tela cheia e use em Modo Avião sem internet.
                </p>
              </div>
            </div>
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="btn-3d min-h-[48px] shrink-0 rounded-xl bg-accent px-5 text-[15px] font-bold text-accent-ink hover:bg-accent-hover whitespace-nowrap"
              >
                Instalar app
              </button>
            ) : (
              <button
                type="button"
                onClick={() => isIOS ? setShowIOSGuide(true) : window.alert("No menu do navegador, escolha Instalar aplicativo ou Adicionar à tela inicial.")}
                className="btn-3d-soft min-h-[48px] shrink-0 rounded-xl border border-accent/45 bg-accent-surface px-5 text-[15px] font-semibold text-accent-soft whitespace-nowrap"
              >
                Como instalar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Local Data */}
      <div className="card-3d rounded-3xl border border-line bg-surface p-5 space-y-3">
        <div>
          <h2 className="text-[16px] font-bold text-ink">
            Seus dados neste aparelho
          </h2>
          <p className="mt-1 text-[14px] text-ink-muted">
            Perfil e comprovantes ficam apenas neste navegador. Apagar os registros mantém seu perfil.
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestClearExample}
          disabled={!hasExample}
          className="btn-3d-soft flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-accent-surface px-4 text-left text-[15px] font-semibold text-accent-soft hover:bg-accent hover:text-accent-ink disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="flex items-center gap-3">
            <Eraser className="h-5 w-5 shrink-0" />
            Apagar exemplo e começar do zero
          </span>
          {!hasExample && (
            <span className="text-[12px] font-normal text-ink-muted">
              Já removido
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onRequestClearAll}
          className="btn-3d-soft flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-line-strong bg-inset px-4 text-left text-[15px] font-medium text-ink-secondary hover:border-[#8F443A]/55 hover:text-[#77362E]"
        >
          <Trash2 className="h-5 w-5 shrink-0" />
          Apagar todos os registros
        </button>
      </div>

      {/* Credits section */}
      <div className="card-3d rounded-3xl border border-line bg-surface p-5">
        <h2 className="text-[16px] font-bold text-ink">Sobre o AVITTA</h2>
        <p className="mt-1 text-[14px] text-ink-muted">
          Uma criação de Ana Viana
        </p>
        <div className="mt-3">
          <BrandPill />
        </div>
        <p className="mt-4 border-t border-line pt-3 text-[13px] text-ink-muted">
          Versão {__APP_VERSION__}
        </p>
      </div>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Como instalar no iPhone"
        >
          <div className="card-3d-featured w-full max-w-sm rounded-3xl border border-line-strong bg-surface p-6">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-ink">
                Instalar no iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fechar instruções"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-raised hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] text-ink-secondary">
              <li>Toque em <strong>Compartilhar</strong> no Safari.</li>
              <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
              <li>Toque em <strong>Adicionar</strong>.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-3d mt-6 min-h-[48px] w-full rounded-xl bg-accent text-[15px] font-bold text-accent-ink hover:bg-accent-hover"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
