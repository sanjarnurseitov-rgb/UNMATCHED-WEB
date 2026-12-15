import {identityKey, isPlaceholder} from './normalize';
import type {Match} from './types';

type Pair = { heroes: string[]; games: number; wins: number };
type Summary = { games: number; wins: number; pairs: Map<string, Pair> };

// One result per player per match. A pair keeps its identity if the seats swap.
export function dualControlStats(matches: Match[]) {
  const totals = new Map<string, Summary>();
  for (const match of matches) {
    if (!match.valid || match.mode !== '2v2' || !match.winner) continue;
    const counted = new Set<string>();
    for (const {player, team, heroes} of match.dualControl) {
      const id = identityKey(player);
      if (!id || isPlaceholder(player) || counted.has(id)) continue;
      counted.add(id);
      const summary = totals.get(id) ?? {games: 0, wins: 0, pairs: new Map<string, Pair>()};
      const pairKey = JSON.stringify(heroes.map(identityKey).sort());
      const pair = summary.pairs.get(pairKey) ?? {heroes, games: 0, wins: 0};
      const win = Number(match.winner === (team === 1 ? 't1' : 't2'));
      summary.games++;
      summary.wins += win;
      pair.games++;
      pair.wins += win;
      summary.pairs.set(pairKey, pair);
      totals.set(id, summary);
    }
  }
  return totals;
}
