import type { Activity, MilestoneKey } from '../types/avitta';

export const MILESTONE_MESSAGES: Record<MilestoneKey, string[]> = {
  25: [
    'Que bom, você começou. Isso já é muito.',
    'O primeiro passo foi dado, com calma e coragem.',
    'Lembre com carinho do seu propósito: {propósito}',
    'Você está cuidando de você agora.',
    'Não precisa ser perfeito. Só precisa continuar.',
  ],
  50: [
    'Metade cumprida. Que orgulho de você.',
    'Você está indo muito bem, de verdade.',
    'Seu propósito segue te guiando: {propósito}',
    'O mundo lá fora espera. Este tempo é só seu.',
    'Você é capaz, e está provando isso agora.',
  ],
  75: [
    'Falta pouquinho. Você consegue.',
    'Três quartos cumpridos, com tanta dedicação.',
    'Seu propósito está quase cumprido: {propósito}',
    'Se cansar, respira. Você está quase lá.',
    'Mais um trechinho e você conclui.',
  ],
  100: [
    'Você conseguiu. Atividade concluída, com carinho.',
    'Que bonito ver você cumprindo o que decidiu.',
    'Propósito cumprido: {propósito}',
    'Pode desligar o Modo Avião e voltar ao mundo, renovado.',
    'Você se cuidou hoje. Isso importa muito.',
  ],
};

export const AIRPLANE_STEP_BY_STEP =
  'Ative o Modo Avião nos controles do celular e desligue o Wi-Fi. Se a conexão voltar, será preciso recomeçar.';

export const EMERGENCY_TIMEOUT_MESSAGE =
  'Seu tempo de emergência terminou. Quando estiver pronto, ative o Modo Avião e continue de onde parou.';

export function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

export function getDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysToKey(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return getDateKey(d);
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  return `${pad2(m)}:${pad2(s)}`;
}

export function formatDurationLabel(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

export function formatDateFriendly(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) {
    const d = parseDateKey(dateKey);
    const weekday = d.toLocaleDateString('pt-BR', { weekday: 'long' });
    const dm = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
    return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${dm}`;
  }
  if (dateKey === addDaysToKey(todayKey, -1)) return 'Ontem';
  const d = parseDateKey(dateKey);
  const str = d.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
  });
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function canStartActivity(draft: {
  title: string;
  purpose: string;
  finishCriteria: string;
  durationMinutes: number;
}): boolean {
  return (
    draft.title.trim().length > 0 &&
    draft.purpose.trim().length > 0 &&
    draft.finishCriteria.trim().length > 0 &&
    Number.isFinite(draft.durationMinutes) &&
    draft.durationMinutes >= 1
  );
}

export function computePercent(elapsedSeconds: number, durationMinutes: number): number {
  const total = Math.max(1, durationMinutes * 60);
  return Math.min(100, Math.round((Math.max(0, elapsedSeconds) / total) * 100));
}

export function detectNewMilestone(
  percent: number,
  alreadyShown: MilestoneKey[]
): MilestoneKey | null {
  const thresholds: MilestoneKey[] = [25, 50, 75, 100];
  let latest: MilestoneKey | null = null;
  for (const t of thresholds) {
    if (percent >= t && !alreadyShown.includes(t)) {
      latest = t;
    }
  }
  return latest;
}

export function pickMilestoneMessage(
  milestone: MilestoneKey,
  purpose: string,
  rng: () => number = Math.random
): string {
  const pool = MILESTONE_MESSAGES[milestone];
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  const cleanPurpose = purpose.trim() || 'cuidar do que importa';
  return pool[idx].replace(/\{propósito\}/g, cleanPurpose);
}

function timeToMinutes(t?: string): number {
  if (!t) return 9999;
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 9999;
  return h * 60 + m;
}

export function sortTodayActivities(activities: Activity[]): Activity[] {
  return [...activities].sort((a, b) => {
    // Active focus first
    if (a.status === 'em_foco' && b.status !== 'em_foco') return -1;
    if (b.status === 'em_foco' && a.status !== 'em_foco') return 1;
    // Planned before finished
    const aOpen = a.status === 'planejada' || a.status === 'em_foco';
    const bOpen = b.status === 'planejada' || b.status === 'em_foco';
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    // Sort by scheduled time, then creation order
    const td = timeToMinutes(a.scheduledTime) - timeToMinutes(b.scheduledTime);
    if (td !== 0) return td;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function calculateStreak(
  activities: Activity[],
  todayKey: string = getDateKey()
): number {
  const fulfilledDates = new Set(
    activities.filter((a) => a.status === 'cumprida').map((a) => a.date)
  );
  if (fulfilledDates.size === 0) return 0;

  let cursor = fulfilledDates.has(todayKey)
    ? todayKey
    : addDaysToKey(todayKey, -1);

  let streak = 0;
  while (fulfilledDates.has(cursor)) {
    streak++;
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

export function calculateCompletionStats(activities: Activity[]): {
  completed: number;
  abandoned: number;
  emergenciesCount: number;
  completionRate: number;
} {
  let completed = 0;
  let abandoned = 0;
  let emergenciesCount = 0;

  for (const a of activities) {
    if (a.status === 'cumprida') completed++;
    if (a.status === 'desistida') abandoned++;
    emergenciesCount += a.emergencies.length;
  }

  const finished = completed + abandoned;
  const completionRate = finished === 0 ? 0 : Math.round((completed / finished) * 100);

  return { completed, abandoned, emergenciesCount, completionRate };
}

export function stripExampleActivities(activities: Activity[]): Activity[] {
  return activities.filter((a) => !a.isExample);
}
