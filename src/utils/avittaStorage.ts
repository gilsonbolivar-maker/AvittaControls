import type { Activity, AppData } from '../types/avitta';
import { getDateKey } from './avittaRules';

const STORAGE_KEY = 'avittacontrol_acolhedor_v1';

export function uid(prefix = 'act'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Primeira abertura traz apenas UMA atividade de exemplo para a pessoa entender o fluxo.
 */
export function createInitialSeed(now: Date = new Date()): AppData {
  const today = getDateKey(now);
  const example: Activity = {
    id: 'exemplo_inicial_avitta',
    title: 'Organizar minha semana com calma',
    purpose: 'Começar os próximos dias com a mente leve e clareza no que importa',
    finishCriteria: 'Escrever as 3 prioridades da semana em uma folha ou bloco de notas',
    durationMinutes: 25,
    date: today,
    status: 'planejada',
    elapsedSeconds: 0,
    reachedPercent: 0,
    milestonesShown: [],
    emergencies: [],
    createdAt: now.toISOString(),
    isExample: true,
  };

  return {
    activities: [example],
    settings: {
      soundEnabled: true,
    },
  };
}

export function loadAvittaData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeed();
      saveAvittaData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      settings: {
        soundEnabled: parsed.settings?.soundEnabled ?? true,
      },
    };
  } catch {
    return {
      activities: [],
      settings: { soundEnabled: true },
    };
  }
}

export function saveAvittaData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Armazenamento local indisponível
  }
}

/**
 * Aviso sonoro suave e acolhedor (usado quando o tempo de emergência termina).
 */
export function playGentleCallSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = ctx.currentTime + idx * 0.24;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  } catch {
    // Som pode estar bloqueado pelo navegador
  }
}
