/**
 * Match results.
 *
 * Small helpers shared by the statistics engine (server) and the interactive
 * components (client): who won which seats, and whether a given player won
 * a given match.
 *
 * The sheet encodes the winner positionally:
 *   1 vs 1 — "Игрок 1" / "Игрок 2"  → winner 'p1' / 'p2'
 *   2 vs 2 — "Команда 1" / "Команда 2" → winner 't1' / 't2'
 */
import { identityKey, isPlaceholder } from './normalize';
import type { Match } from './types';

/** Who won, expressed as the set of winning seats (0-based within the match). */
export function winningSeats(match: Match): Set<number> {
  const seats = new Set<number>();
  if (match.mode === '1v1') {
    if (match.winner === 'p1') seats.add(0);
    else if (match.winner === 'p2') seats.add(1);
  } else if (match.winner === 't1') {
    seats.add(0);
    seats.add(1);
  } else if (match.winner === 't2') {
    seats.add(2);
    seats.add(3);
  }
  return seats;
}

/**
 * Whether the given seat won.
 *
 * In 2 vs 2 both seats of a team share the team's result, which is what makes
 * a dual-control player (one player on both seats of a team) resolve correctly.
 */
export function seatWon(match: Match, seat: number, winning: Set<number>): boolean {
  if (match.mode === '1v1') return winning.has(seat);
  const team = seat < 2 ? 1 : 2;
  return team === 1 ? winning.has(0) : winning.has(2);
}

/**
 * The result of a match for one player.
 *
 * Returns `null` when the match has no recorded winner or the player is not
 * part of it.
 */
export function resultForPlayer(
  match: Match,
  playerName: string,
): 'win' | 'loss' | 'draw' | null {
  if (!match.winner) return null;
  const key = identityKey(playerName);
  const winning = winningSeats(match);
  const seats = match.players
    .map((player, seat) => ({ player, seat }))
    .filter((entry) => entry.player && !isPlaceholder(entry.player))
    .filter((entry) => identityKey(entry.player) === key)
    .map((entry) => entry.seat);
  if (seats.length === 0) return null;
  const won = seats.some((seat) => seatWon(match, seat, winning));
  return won ? 'win' : 'loss';
}

/** Sort key for "newest first" ordering. */
export function matchRecency(match: Match): number {
  if (match.timestamp) {
    const time = Date.parse(match.timestamp);
    if (!Number.isNaN(time)) return time;
  }
  // Rows entered later in the sheet are newer.
  return match.rowNumber;
}

/** Use sheet order for games with the same timestamp. */
export function latestByMode(matches: Match[]) {
  const latest: Partial<Record<Match['mode'], Match>> = {};
  for (const match of matches) {
    if (!match.valid || !match.winner) continue;
    const prev = latest[match.mode];
    if (!prev || matchRecency(match) > matchRecency(prev) ||
      (matchRecency(match) === matchRecency(prev) && match.rowNumber > prev.rowNumber)) {
      latest[match.mode] = match;
    }
  }
  return latest;
}

// The sheet stores local wall-clock dates. Keep midnight games on their original
// day regardless of the server or viewer's time zone.
export function matchDay(match: Match) {
  if (!match.timestamp) return '';
  const raw = match.timestampRaw.trim();
  const parts = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (parts) return [parts[1].padStart(2, '0'), parts[2].padStart(2, '0'), parts[3]].join('.');
  return (raw.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? match.timestamp.slice(0, 10)).split('-').reverse().join('.');
}

export function latestDayMatches(matches: Match[]) {
  const latest = latestByMode(matches);
  const groups: Record<Match['mode'], Match[]> = { '1v1': [], '2v2': [] };
  for (const mode of ['1v1', '2v2'] as const) {
    const first = latest[mode];
    if (!first) continue;
    const day = matchDay(first);
    groups[mode] = !day ? [first] : matches
      .filter(m => m.mode === mode && m.valid && m.winner && matchDay(m) === day)
      .sort((a, b) => matchRecency(b) - matchRecency(a) || b.rowNumber - a.rowNumber);
  }
  return groups;
}
