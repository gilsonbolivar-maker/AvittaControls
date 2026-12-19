import test from 'node:test';
import assert from 'node:assert/strict';
import type { Activity } from '../types/avitta';
import {
  calculateCompletionStats,
  calculateStreak,
  canStartActivity,
  computePercent,
  detectNewMilestone,
  formatClock,
  pickMilestoneMessage,
  sortTodayActivities,
  stripExampleActivities,
} from './avittaRules';

const makeActivity = (overrides: Partial<Activity>): Activity => ({
  id: 'a1',
  title: 'Escrever capítulo',
  purpose: 'Concluir meu projeto pessoal com leveza',
  finishCriteria: 'Fechar 2 páginas revisadas',
  durationMinutes: 25,
  date: '2026-12-19',
  status: 'planejada',
  elapsedSeconds: 0,
  reachedPercent: 0,
  milestonesShown: [],
  emergencies: [],
  createdAt: '2026-12-19T10:00:00.000Z',
  ...overrides,
});

test('canStartActivity requires all three decision fields and valid duration', () => {
  assert.equal(
    canStartActivity({
      title: 'Ler livro',
      purpose: 'Descansar a mente',
      finishCriteria: 'Ler 10 páginas',
      durationMinutes: 25,
    }),
    true
  );
  assert.equal(
    canStartActivity({
      title: '   ',
      purpose: 'Descansar a mente',
      finishCriteria: 'Ler 10 páginas',
      durationMinutes: 25,
    }),
    false
  );
  assert.equal(
    canStartActivity({
      title: 'Ler livro',
      purpose: '',
      finishCriteria: 'Ler 10 páginas',
      durationMinutes: 25,
    }),
    false
  );
  assert.equal(
    canStartActivity({
      title: 'Ler livro',
      purpose: 'Descansar',
      finishCriteria: '',
      durationMinutes: 25,
    }),
    false
  );
});

test('computePercent and detectNewMilestone trigger at 25/50/75/100 cleanly', () => {
  assert.equal(computePercent(0, 20), 0);
  assert.equal(computePercent(300, 20), 25);
  assert.equal(computePercent(600, 20), 50);
  assert.equal(computePercent(900, 20), 75);
  assert.equal(computePercent(1250, 20), 100);

  assert.equal(detectNewMilestone(24, []), null);
  assert.equal(detectNewMilestone(25, []), 25);
  assert.equal(detectNewMilestone(50, [25]), 50);
  assert.equal(detectNewMilestone(75, [25, 50]), 75);
  assert.equal(detectNewMilestone(100, [25, 50, 75]), 100);
  assert.equal(detectNewMilestone(100, [25, 50, 75, 100]), null);
});

test('pickMilestoneMessage interpolates user purpose cleanly', () => {
  // Index 2 in every milestone array contains {propósito}
  const msg25 = pickMilestoneMessage(25, 'cuidar da minha saúde', () => 0.45);
  assert.equal(
    msg25,
    'Lembre com carinho do seu propósito: cuidar da minha saúde'
  );
  const msg100 = pickMilestoneMessage(100, 'ler com paz', () => 0.45);
  assert.equal(msg100, 'Propósito cumprido: ler com paz');
});

test('formatClock formats mm:ss and hh:mm:ss', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(65), '01:05');
  assert.equal(formatClock(3605), '01:00:05');
});

test('calculateStreak counts consecutive days with at least one fulfilled activity', () => {
  const list = [
    makeActivity({ id: '1', date: '2026-12-17', status: 'cumprida' }),
    makeActivity({ id: '2', date: '2026-12-18', status: 'cumprida' }),
    makeActivity({ id: '3', date: '2026-12-19', status: 'planejada' }),
  ];
  assert.equal(calculateStreak(list, '2026-12-19'), 2);

  const listWithToday = [
    ...list,
    makeActivity({ id: '4', date: '2026-12-19', status: 'cumprida' }),
  ];
  assert.equal(calculateStreak(listWithToday, '2026-12-19'), 3);
});

test('calculateCompletionStats summarizes fulfilled, abandoned and emergencies', () => {
  const list = [
    makeActivity({
      id: '1',
      status: 'cumprida',
      emergencies: [
        {
          id: 'e1',
          startedAt: '2026-12-19T10:00:00Z',
          durationSeconds: 120,
          timedOut: false,
        },
      ],
    }),
    makeActivity({
      id: '2',
      status: 'desistida',
      feelingNote: 'Estava cansado hoje.',
    }),
    makeActivity({ id: '3', status: 'planejada' }),
  ];
  const stats = calculateCompletionStats(list);
  assert.equal(stats.completed, 1);
  assert.equal(stats.abandoned, 1);
  assert.equal(stats.emergenciesCount, 1);
  assert.equal(stats.completionRate, 50);
});

test('sortTodayActivities puts em_foco first and scheduled tasks in order', () => {
  const sorted = sortTodayActivities([
    makeActivity({ id: 'late', scheduledTime: '18:00' }),
    makeActivity({ id: 'done', status: 'cumprida', scheduledTime: '08:00' }),
    makeActivity({ id: 'active', status: 'em_foco', scheduledTime: '14:00' }),
    makeActivity({ id: 'early', scheduledTime: '09:00' }),
  ]);
  assert.deepEqual(
    sorted.map((x) => x.id),
    ['active', 'early', 'late', 'done']
  );
});

test('stripExampleActivities removes only the first-run example activity', () => {
  const cleaned = stripExampleActivities([
    makeActivity({ id: 'ex', isExample: true }),
    makeActivity({ id: 'mine', isExample: false }),
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 'mine');
});
