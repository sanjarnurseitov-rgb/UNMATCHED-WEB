import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCurated1v1, parseCurated2v2, parseMatchesSheet } from '../src/lib/parse';
import { computeStats } from '../src/lib/stats';
import { heroDetails } from '../src/lib/hero-details';

const duel = ['', '1 vs 1', 'Фёдор', 'Чёрная Пантера', 'Саша', 'Алиса', 'Лес', 'Игрок 1'];
const team = ['09.03.2024', '2 vs 2', 'Замок', 'Федор', 'Робин', 'Фёдор', 'Алиса',
  'Иван', 'Медуза', 'Саша', 'Малдун', 'Команда 2'];
const formTeam = [...team.slice(0, 2), ...Array(8).fill(''), ...team.slice(2)];
const reference = { players: [], heroes: [], maps: [] };

test('a placeholder never earns player stats but its matches and heroes still count', () => {
  const solo = [...duel];
  solo[2] = 'НОУНЕЙМ1';
  const pair = [...team];
  pair[3] = 'Ноунейм1';
  const row = [...pair.slice(0, 2), ...Array(8).fill(''), ...pair.slice(2)];
  const stats = compare([solo, row, row, row], [solo], [pair, pair, pair]);
  assert.deepEqual(stats.consistency.crossCheck.players, { sheet: 10, app: 10, mismatches: [] });
  assert.equal(stats.totals.validMatches, 4);
  assert.equal(stats.totals.uniquePlayers, 3);
  assert.equal(stats.players.some(p => p.name.toLowerCase() === 'ноунейм1'), false);
  assert.equal(stats.players.find(p => p.name === 'Саша')?.losses, 1);
  assert.equal(stats.heroes.find(h => h.name === 'Чёрная Пантера')?.wins, 1);
  assert.equal(stats.heroSynergies.length, 2);
  assert.equal(stats.playerSynergies.length, 1);
  assert.equal(stats.headToHead.some(p => [p.a, p.b].some(n => n.toLowerCase() === 'ноунейм1')), false);
  const { matches } = parseMatchesSheet([[], solo, row]);
  assert.equal(heroDetails(matches, 'Робин').players.length, 0);
  const repeated = [...row];
  repeated[13] = 'ноунейм1';
  assert.equal(parseMatchesSheet([[], repeated]).matches[0].dualControl.length, 0);
});

function compare(form: string[][], duels: string[][], teams: string[][]) {
  const { matches, rejected } = parseMatchesSheet([['Отметка времени'], ...form]);
  return computeStats(matches, reference, {
    rejectedRows: rejected,
    curated: {
      oneVsOne: parseCurated1v1([['Дата'], ...duels]),
      twoVsTwo: parseCurated2v2([['Дата'], ...teams]),
    },
  });
}

test('undated duels and dual-control games count beyond 5000 rows in both sheets', () => {
  const n = 2501;
  const duels = Array(n).fill(duel);
  const stats = compare([...duels, ...Array(n).fill(formTeam)], duels, Array(n).fill(team));
  const check = stats.consistency.crossCheck;
  assert.equal(stats.totals.validMatches, 2 * n);
  assert.equal(stats.totals.dualControlMatches, n);
  assert.equal(stats.timeline.reduce((sum, m) => sum + m.matches, 0), n);
  assert.equal(stats.players.find((p) => p.name === 'Фёдор')?.games, 2 * n);
  assert.equal(stats.maps.find((m) => m.name === 'Лес')?.matches, n);
  assert.equal(stats.heroSynergies.length, 2);
  assert.equal(stats.playerSynergies.length, 1);
  assert.equal(stats.matchups[0].games, n);
  assert.equal(stats.matchups[0].winsA + stats.matchups[0].winsB, n);
  assert.ok(stats.consistency.heroTotalsOk && check.available);
  assert.deepEqual(check.heroes, { sheet: 6 * n, app: 6 * n, mismatches: [] });
  assert.deepEqual(check.players, { sheet: 5 * n, app: 5 * n, mismatches: [] });
  assert.deepEqual(check.rowDifferences, []);
});

test('row numbers preserve gaps and duplicate counts, ignoring spelling variants', () => {
  const variant = [...duel];
  variant[2] = 'Федор';
  variant[3] = 'Черная Пантера';
  const check = compare([duel, [], duel], [variant], [[], team]).consistency.crossCheck;
  assert.deepEqual(check.rowDifferences.map((r) => [r.source, r.mode, r.rowNumber]), [
    ['form', '1v1', 4], ['curated', '2v2', 3],
  ]);
  assert.equal(check.heroes.sheet, 6);
  assert.equal(check.heroes.app, 4);
});

test('a seat swap is visible even when all player and hero totals agree', () => {
  const swapped = [...duel];
  [swapped[2], swapped[4]] = [duel[4], duel[2]];
  const check = compare([duel], [swapped], []).consistency.crossCheck;
  assert.deepEqual(check.players.mismatches, []);
  assert.deepEqual(check.heroes.mismatches, []);
  assert.equal(check.rowDifferences.length, 2);
});

test('missing winner remains invalid, missing check data remains unavailable', () => {
  const stats = compare([duel, duel.slice(0, 7)], [], []);
  assert.equal(stats.totals.validMatches, 1);
  assert.equal(stats.rejectedRows[0].rowNumber, 3);
  assert.equal(stats.consistency.crossCheck.available, false);
});

test('identical lineups keep the dated game paired when the undated one was dropped', () => {
  const dated = ['09.03.2024 12:00:00', ...duel.slice(1)];
  const control = ['09.03.2024', ...duel.slice(1)];
  const check = compare([duel, dated], [control], []).consistency.crossCheck;
  assert.deepEqual(check.rowDifferences.map((r) => r.rowNumber), [2]);
});

test('Календарная шкала сохраняет месяцы без партий и смену года', () => {
  const rows = ['11.02.2026', '11.12.2025', '15.12.2025'].map(date => [date, ...duel.slice(1)]);
  const { matches } = parseMatchesSheet([[], ...rows]);
  const stats = computeStats(matches, reference);
  assert.deepEqual(stats.timeline.map(m => [m.month, m.matches]), [
    ['дек 2025', 2], ['янв 2026', 0], ['фев 2026', 1],
  ]);
});
