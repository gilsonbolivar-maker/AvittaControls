import type { Activity } from '../types/avitta';
import { addDaysToKey, parseDateKey } from './avittaRules';

export function weekOf(date: string) {
  const monday = addDaysToKey(date, -((parseDateKey(date).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(monday, i));
}
export function planned(a: Activity) {
  return (
    !a.googleCancelled && (a.status === 'planejada' || a.status === 'em_foco')
  );
}
export function dayStats(all: Activity[], date: string) {
  const items = all.filter((a) => a.date === date && !a.googleCancelled);
  let late = 0,
    onTime = 0,
    pending = 0;
  for (const a of items) {
    if (planned(a)) pending++;
    if (a.status !== 'cumprida') continue;
    const deadline = a.scheduledTime
      ? Date.parse(date + 'T' + a.scheduledTime) + a.durationMinutes * 60000
      : Date.parse(addDaysToKey(date, 1) + 'T00:00') - 1;
    if (a.finishedAt && Date.parse(a.finishedAt) > deadline) late++;
    else onTime++;
  }
  const done = late + onTime,
    total = done + pending;
  return {
    late,
    onTime,
    pending,
    done,
    total,
    percent: total ? Math.round((done * 100) / total) : 0,
  };
}
export function reminders(all: Activity[], now: number) {
  return all
    .flatMap((a) => {
      if (!planned(a) || !a.scheduledTime || a.elapsedSeconds > 0) return [];
      const start = Date.parse(a.date + 'T' + a.scheduledTime);
      return [10, 0]
        .map((minutes) => {
          const at = start - minutes * 60000;
          return { at, key: a.id + '-' + at, activity: a, minutes };
        })
        .filter(
          (r) =>
            r.at >= now - 86400000 && r.at >= Date.parse(a.createdAt) - 60000,
        );
    })
    .sort((a, b) => a.at - b.at);
}
