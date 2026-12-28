import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMatchRow } from '../src/lib/parse';
import { latestByMode, winningSeats } from '../src/lib/results';

const duel = parseMatchRow(['10.12.2026 17:00:00', '1 vs 1', 'А', 'Элис', 'Б', 'Медуза', 'Поле', 'Игрок 2'], 6);
const team = parseMatchRow(['11.12.2026 17:00:00', '2 vs 2', ...Array(8).fill(''),
  'Поле', 'А', 'Локи', 'А', 'Тор', 'В', 'Гудини', 'Г', 'Медуза', 'Команда 1'], 7);

test('Последняя партия каждого формата определяется по дате, затем по строке', () => {
  const later = { ...duel, rowNumber: 8 };
  const older = { ...duel, timestamp: '2020-01-02T00:00:00Z', rowNumber: 50 };
  const invalid = { ...team, valid: false, rowNumber: 51 };
  assert.deepEqual(latestByMode([duel, team, later, older, invalid]), { '1v1': later, '2v2': team });
  assert.deepEqual(latestByMode([later, duel]), { '1v1': later });
  assert.deepEqual(latestByMode([{ ...duel, winner: null }]), {});
});

test('Отмечается вся победившая сторона, включая два героя одного игрока', () => {
  assert.deepEqual([...winningSeats(duel)], [1]);
  assert.deepEqual([...winningSeats(team)], [0, 1]);
  assert.deepEqual([...winningSeats({ ...team, winner: 't2' })], [2, 3]);
  assert.deepEqual(team.heroes, ['Локи', 'Тор', 'Гудини', 'Медуза']);
});
