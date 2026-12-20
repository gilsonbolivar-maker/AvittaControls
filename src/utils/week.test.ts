import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeed } from './avittaStorage';
import { weekOf, dayStats, reminders } from './week';
const date = '2026-12-20';
const a = {
  ...createInitialSeed(new Date(date + 'T07:00')).activities[0],
  scheduledTime: '08:00',
};
test('domingo termina a semana e segunda abre inclusive na virada do ano', () => {
  assert.equal(weekOf(date)[0], '2026-12-14');
  assert.equal(weekOf('2027-01-01')[6], '2027-01-03');
});
test('conta prazos, exclui tentativas, cancelamentos e desistências', () => {
  const done = {
    ...a,
    status: 'cumprida' as const,
    finishedAt: date + 'T08:25',
  };
  assert.deepEqual(
    dayStats(
      [
        a,
        done,
        { ...done, finishedAt: date + 'T08:26' },
        { ...a, status: 'interrompida' },
        { ...a, status: 'desistida' },
        { ...a, googleCancelled: true },
      ],
      date,
    ),
    { done: 2, total: 3, pending: 1, onTime: 1, late: 1, percent: 67 },
  );
});
test('avisos atravessam a meia-noite e não repetem atividades já iniciadas', () => {
  const midnight = { ...a, date: '2026-12-21', scheduledTime: '00:05' };
  const alerts = reminders(
    [
      midnight,
      { ...a, elapsedSeconds: 10 },
      { ...a, status: 'cumprida' },
      { ...a, googleCancelled: true },
    ],
    Date.parse(date + 'T23:55'),
  );
  assert.deepEqual(
    alerts.map((i) => i.at),
    [Date.parse(date + 'T23:55'), Date.parse('2026-12-21T00:05')],
  );
});
