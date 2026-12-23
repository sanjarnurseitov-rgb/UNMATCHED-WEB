import { identityKey, isPlaceholder, isUnknownMap, mapKey, pickDisplayName } from './normalize';
import { seatWon, winningSeats } from './results';
import type { GameMode, Match, WinRecord } from './types';

export const MODES = ['1v1', '2v2'] as const;

export interface HeroPlayerStat {
  key: string;
  name: string;
  byMode: Record<GameMode, WinRecord>;
}

function emptyRecord(): WinRecord {
  return { games: 0, wins: 0, losses: 0, winRate: 0 };
}

function count(record: WinRecord, won: boolean) {
  record.games++;
  if (won) record.wins++;
  else record.losses++;
  record.winRate = record.wins / record.games;
}

function rankPlayers(players: HeroPlayerStat[], mode: GameMode) {
  return players.filter((player) => player.byMode[mode].games > 0).sort((a, b) => {
    const left = a.byMode[mode];
    const right = b.byMode[mode];
    return right.games - left.games || right.winRate - left.winRate || a.name.localeCompare(b.name, 'ru');
  });
}

function modeBucket() {
  return {
    record: emptyRecord(),
    matches: 0,
    maps: new Map<string, { name: string; games: number }>(),
  };
}

/** Build only the open hero's records, using the same valid matches as the dashboard. */
export function heroDetails(matches: Match[], heroName: string) {
  const heroKey = identityKey(heroName);
  const modes = { '1v1': modeBucket(), '2v2': modeBucket() };
  const players = new Map<string, { names: string[]; byMode: Record<GameMode, WinRecord> }>();

  for (const match of matches) {
    if (!match.valid) continue;
    const bucket = modes[match.mode];
    bucket.matches++;

    // Each hero occupies one seat, even when a player controls both teammates.
    const seat = match.heroes.findIndex((hero) => identityKey(hero) === heroKey);
    if (seat < 0) continue;
    const won = seatWon(match, seat, winningSeats(match));
    count(bucket.record, won);

    const map = match.map?.trim();
    if (map && !isUnknownMap(map)) {
      const key = mapKey(map);
      const entry = bucket.maps.get(key) ?? { name: map, games: 0 };
      entry.games++;
      bucket.maps.set(key, entry);
    }

    const name = match.players[seat];
    if (!name || isPlaceholder(name)) continue;
    const key = identityKey(name);
    let player = players.get(key);
    if (!player) {
      player = { names: [], byMode: { '1v1': emptyRecord(), '2v2': emptyRecord() } };
      players.set(key, player);
    }
    player.names.push(name);
    count(player.byMode[match.mode], won);
  }

  const records = Array.from(players, ([key, { names, byMode }]) => ({
    key, name: pickDisplayName(names), byMode,
  }));
  const total = (player: HeroPlayerStat) => player.byMode['1v1'].games + player.byMode['2v2'].games;
  const wins = (player: HeroPlayerStat) => player.byMode['1v1'].wins + player.byMode['2v2'].wins;
  records.sort((a, b) => total(b) - total(a) || wins(b) - wins(a) || a.name.localeCompare(b.name, 'ru'));

  const summary = (mode: GameMode) => {
    const { record, matches, maps } = modes[mode];
    return {
      ...record,
      pickRate: matches ? record.games / matches : 0,
      players: rankPlayers(records, mode),
      maps: [...maps.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name, 'ru')).slice(0, 5),
    };
  };
  return { players: records, '1v1': summary('1v1'), '2v2': summary('2v2') };
}

export type HeroDetails = ReturnType<typeof heroDetails>;
