import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMatchesSheet } from '../src/lib/parse';
import { computeStats } from '../src/lib/stats';
import { leadingPair, playerAwards } from '../src/lib/player-awards';
import type { PairSynergy } from '../src/lib/types';

test('Дебют, первая победа, двойной контроль и исключение заглушки', () => {
  const row = ['11.12.2026','2 vs 2',...Array(8).fill(''),'Лес','Вася','Медуза','Вася','Алиса','Ноунейм1','Тор','Петя','Локи','Команда 1'];
  const records = (count: number) => computeStats(parseMatchesSheet([[], ...Array(count).fill(row)]).matches,
    {players:[], heroes:[], maps:[]}).players;
  const start = records(1);
  assert.equal(start.length,2);
  const earned = (name: string) => playerAwards(start.find(p => p.name === name)!).filter(a => a.earned).map(a => a.id);
  assert.deepEqual(earned('Вася'), ['flag','bolt']);
  assert.deepEqual(earned('Петя'), ['bolt']);
  const five = records(5).find(p => p.name === 'Вася')!;
  assert.equal(five.games,5);
  assert.equal(playerAwards(five).find(a => a.id === 'masks')?.earned,true);
  assert.equal(playerAwards(five).find(a => a.id === 'shield')?.earned,false);
});

test('Пороги синергии и выбор самой сыгранной пары', () => {
  function pair(games: number, wins: number): PairSynergy {
    return { key:String(games), members:['А','Б'], games, wins, losses:games-wins, winRate:wins/games };
  }
  const pairs = [pair(20,8),pair(3,3),pair(10,7),pair(6,5),pair(20,10)];
  assert.equal(leadingPair(pairs,3),pairs[1]);
  assert.equal(leadingPair(pairs,6),pairs[3]);
  assert.equal(leadingPair(pairs,10),pairs[2]);
  assert.equal(leadingPair(pairs,'max'),pairs[4]);
  assert.equal(leadingPair([pairs[1]],6),null);
  assert.equal(leadingPair([], 'max'),null);
});
