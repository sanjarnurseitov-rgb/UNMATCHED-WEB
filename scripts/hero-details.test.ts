import assert from 'node:assert/strict';
import test from 'node:test';
import { heroDetails } from '../src/lib/hero-details';
import { parseMatchRow, parseMatchesSheet } from '../src/lib/parse';
import { computeStats } from '../src/lib/stats';
import snapshot from '../src/lib/snapshot.json';

const duel = parseMatchRow(['', '1 vs 1', 'Фёдор', 'Пантера', 'Саша', 'Алиса', 'Лес', 'Игрок 1'], 2);
const team = parseMatchRow([
  '', '2 vs 2', ...Array(8).fill(''), 'Замок',
  'Маша', 'Алиса', 'Саша', 'Медуза', 'Федор', 'Робин', 'Федор', 'Пантера', 'Команда 1',
], 3);

test('separates duel and team results including a second hero under dual control', () => {
  const result = heroDetails([duel, team], 'пантера');
  assert.equal(result.players.length, 1);
  assert.deepEqual(result.players[0].byMode, {
    '1v1': { games: 1, wins: 1, losses: 0, winRate: 1 },
    '2v2': { games: 1, wins: 0, losses: 1, winRate: 0 },
  });
  assert.deepEqual(result['1v1'].maps, [{ name: 'Лес', games: 1 }]);
  assert.deepEqual(result['2v2'].maps, [{ name: 'Замок', games: 1 }]);
  assert.equal(heroDetails([team], 'Медуза')['2v2'].wins, 1);
});

test('ranks only participants in each mode and uses its own valid match count', () => {
  const second = { ...team, players: ['Маша', 'Саша', 'Федор', 'Иван'], winner: 't2' as const };
  const other = { ...duel, heroes: ['Робин', 'Алиса'] };
  const result = heroDetails([duel, team, second, other, { ...duel, valid: false }], 'Пантера');
  assert.equal(result['1v1'].pickRate, 0.5);
  assert.equal(result['2v2'].pickRate, 1);
  assert.equal(result['1v1'].players.length, 1);
  assert.equal(result['2v2'].players[0].name, 'Иван');
  assert.equal(result['2v2'].players[0].byMode['1v1'].games, 0);
  assert.equal(result['2v2'].winRate, 0.5);
});

test('keeps hero games with unknown players and leaves absent modes empty', () => {
  const result = heroDetails([{ ...duel, players: ['Неизвестно', 'Саша'] }], 'Пантера');
  assert.equal(result['1v1'].games, 1);
  assert.equal(result.players.length, 0);
  assert.equal(result['2v2'].pickRate, 0);
  assert.equal(result['2v2'].players.length, 0);
});

test('hero totals by mode match the dashboard for all heroes in the snapshot', () => {
  const { matches } = parseMatchesSheet(snapshot.matches);
  const stats = computeStats(matches, { players: [], heroes: [], maps: [] });
  assert.ok(stats.heroes.length > 0);
  for (const hero of stats.heroes) {
    const details = heroDetails(matches, hero.name);
    for (const mode of ['1v1', '2v2'] as const) {
      const record = details[mode];
      assert.equal(record.games, hero[`games${mode}`], hero.name);
      assert.equal(record.wins, hero[`wins${mode}`], hero.name);
      assert.equal(record.losses, hero[`losses${mode}`], hero.name);
      assert.equal(record.winRate, hero[`winRate${mode}`], hero.name);
    }
  }
});
