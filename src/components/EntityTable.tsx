'use client';

import { useMemo, useState } from 'react';
import { identityKey } from '@/lib/normalize';
import { PlayerBadges } from './PlayerAwards';
import { dualControlStats } from '@/lib/dual-control';
import { Avatar, formatPct } from './ui';
import { HeroAvatar, useHeroModal } from './HeroModal';
import { PlayerAvatar, PlayerLink, usePlayerModal } from './PlayerModal';
import type { DetailedRecord, Match } from '@/lib/types';

/**
 * Leaderboard table for players or heroes.
 *
 * There is exactly ONE modal per entity in the whole app: clicking a hero
 * opens the global hero modal, clicking a player opens the global player
 * modal. This table therefore has no drill-down of its own — it only routes
 * the click to the global modals.
 *
 * `layout="split"` renders two column groups — "1 vs 1" and "2 vs 2" — each
 * with its own games / wins / losses / win-rate, separated by a vertical
 * divider. `layout="combined"` (the default) keeps the single set of totals
 * used by the players table.
 */
export function EntityTable({
  records,
  kind,
  emptyMessage,
  layout = 'combined',
  matches,
}: {
  records: DetailedRecord[];
  kind: 'player' | 'hero';
  emptyMessage: string;
  matches?: Match[];
  layout?: 'combined' | 'split';
}) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'games' | 'winRate' | 'name'>('games');

  // The one and only modals of the app.
  const { openHero } = useHeroModal();
  const { openPlayer } = usePlayerModal();

  const open = (record: DetailedRecord) => {
    if (kind === 'hero') openHero(record.name);
    else openPlayer(record.name);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? records.filter((r) => r.name.toLowerCase().includes(q))
      : records;
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'ru');
      if (sortBy === 'winRate') return b.winRate - a.winRate || b.games - a.games;
      return b.games - a.games;
    });
  }, [records, query, sortBy]);

  if (records.length === 0) {
    return <p className="py-10 text-center text-sm text-parch-500">{emptyMessage}</p>;
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          className="field max-w-xs"
          placeholder={kind === 'player' ? 'Поиск игрока…' : 'Поиск героя…'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex gap-1 rounded-lg border border-ink-700 bg-ink-900 p-1">
          {(
            [
              ['games', 'Игры'],
              ['winRate', 'Винрейт'],
              ['name', 'А–Я'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className="tab-btn px-2.5 py-1 text-xs" style={{paddingInline: 10}}
              data-active={sortBy === key}
              onClick={() => setSortBy(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {layout === 'split' ? (
        <div className="@container">
          <CompactSplitList filtered={filtered} onSelect={open} />
          <SplitTable filtered={filtered} kind={kind} onSelect={open} />
        </div>
      ) : (
        <div className="-mx-1 overflow-x-auto px-1">
          <PlayerCards filtered={filtered} matches={matches} onSelect={open} />
        </div>
      )}
    </>
  );
}

// Keep all four numbers aligned with the same labels in both rows.
const modeGrid = 'grid grid-cols-[1.1fr_.8fr_1fr_1.1fr_1.35fr] items-center text-center';

function ModeRow({ team, games, wins, losses, winRate }: {
  team?: boolean;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
}) {
  return (
    <span className={`${modeGrid} min-h-7 text-[13px] font-medium`}>
      <span className={`text-left text-xs font-bold ${team ? 'text-gold-300' : 'text-azure-400'}`}>
        {team ? '2 на 2' : '1 на 1'}
      </span>
      {games ? (
        <>
          <span>{games}</span>
          <span className="text-emerald-400">{wins}</span>
          <span className="text-crimson-400">{losses}</span>
          <span className="font-bold">{formatPct(winRate)}</span>
        </>
      ) : (
        <span className="col-span-4 text-xs text-parch-500">Нет игр</span>
      )}
    </span>
  );
}

function CompactSplitList({
  filtered,
  onSelect,
}: {
  filtered: DetailedRecord[];
  onSelect: (record: DetailedRecord) => void;
}) {
  return (
    <div className="divide-y divide-ink-600/80 border-y border-ink-600/80 @min-[880px]:hidden">
      {filtered.map((record, index) => (
        <button
          key={record.name}
          type="button"
          onClick={() => onSelect(record)}
          className="block w-full cursor-pointer py-3 text-left text-parch-100 tabular-nums active:bg-ink-700/60 focus-visible:outline-gold-400"
        >
          <span className="mb-2 flex items-center gap-2">
            <span aria-hidden="true"><Avatar name={record.name} image={record.image} /></span>
            <span className="min-w-0 flex-1 text-sm font-semibold leading-tight [overflow-wrap:anywhere]">{record.name}</span>
            <span className="text-xs text-parch-400">#{index + 1}</span>
          </span>
          <span className={`${modeGrid} text-[11px] text-parch-400`}>
            <span className="text-left">Режим</span>
            <span>Игр</span>
            <span>Побед</span>
            <span>Пораж.</span>
            <span>Винрейт</span>
          </span>
          <ModeRow games={record.games1v1} wins={record.wins1v1} losses={record.losses1v1} winRate={record.winRate1v1} />
          <ModeRow team games={record.games2v2} wins={record.wins2v2} losses={record.losses2v2} winRate={record.winRate2v2} />
        </button>
      ))}
    </div>
  );
}

/** Vertical divider between the "1 vs 1" and "2 vs 2" column groups. */
const DIVIDER = 'border-l border-ink-700';

/** Shared cell styling for the numeric columns. */
function numCell(value: number | string, tone = 'text-parch-300') {
  return `py-2 pr-3 text-right tabular-nums ${tone}`;
}

/**
 * Split layout: one column group per mode, with a vertical divider between
 * them. Heroes use this so that 1 vs 1 and 2 vs 2 results can be read side
 * by side instead of being mixed into a single average.
 */
function SplitTable({
  filtered,
  kind,
  onSelect,
}: {
  filtered: DetailedRecord[];
  kind: 'player' | 'hero';
  onSelect: (record: DetailedRecord) => void;
}) {
  return (
    <table className="hidden w-full border-collapse text-sm @min-[880px]:table">
      <thead>
        <tr className="border-b border-ink-700 text-left">
          <th className="stat-label py-2 pr-3" rowSpan={2}>
            #
          </th>
          <th className="stat-label py-2 pr-3" rowSpan={2}>
            Герой
          </th>
          <th
            className="stat-label border-y border-ink-700 bg-ink-850/60 py-1.5 text-center text-azure-300"
            colSpan={4}
          >
            1 vs 1
          </th>
          <th
            className="stat-label border-y border-l border-ink-700 bg-ink-850/60 py-1.5 text-center text-gold-300"
            colSpan={4}
          >
            2 vs 2
          </th>
        </tr>
        <tr className="border-b border-ink-700 text-left">
          <th className="stat-label py-2 pr-3 text-right">Игры</th>
          <th className="stat-label py-2 pr-3 text-right">Побед</th>
          <th className="stat-label py-2 pr-3 text-right">Пораж.</th>
          <th className="stat-label py-2 pr-3 text-right">Винрейт</th>
          <th className={`stat-label ${DIVIDER} py-2 pr-3 text-right`}>Игры</th>
          <th className="stat-label py-2 pr-3 text-right">Побед</th>
          <th className="stat-label py-2 pr-3 text-right">Пораж.</th>
          <th className="stat-label py-2 pr-3 text-right">Винрейт</th>
        </tr>
      </thead>
      <tbody>
        {filtered.map((record, index) => (
          <tr
            key={record.name}
            onClick={() => onSelect(record)}
            title={kind === 'hero' ? 'Открыть профиль героя' : 'Открыть профиль игрока'}
            className="cursor-pointer border-b border-ink-800/70 transition-colors hover:bg-ink-800/40"
          >
            <td className="py-2 pr-3 text-xs text-parch-600">{index + 1}</td>
            <td className="py-2 pr-3">
              <div className="flex items-center gap-2.5">
                {kind === 'hero' ? (
                  <HeroAvatar name={record.name} image={record.image} size={30} />
                ) : (
                  <PlayerAvatar name={record.name} image={record.image} size={30} />
                )}
                {kind === 'hero' ? (
                  <span className="font-medium text-parch-100">{record.name}</span>
                ) : (
                  <PlayerLink
                    name={record.name}
                    className="font-medium text-parch-100"
                  />
                )}
              </div>
            </td>
            <td className={numCell(record.games1v1)}>{record.games1v1 || '—'}</td>
            <td className={numCell(record.wins1v1, 'text-emerald-400')}>{record.wins1v1 || '—'}</td>
            <td className={numCell(record.losses1v1, 'text-crimson-400')}>
              {record.losses1v1 || '—'}
            </td>
            <td className="py-2 pr-3 text-right">
              {record.games1v1 > 0 ? (
                <span className="text-xs font-semibold tabular-nums text-parch-100">
                  {formatPct(record.winRate1v1)}
                </span>
              ) : (
                <span className="text-xs text-parch-600">—</span>
              )}
            </td>
            <td className={`${numCell(record.games2v2)} ${DIVIDER}`}>
              {record.games2v2 || '—'}
            </td>
            <td className={numCell(record.wins2v2, 'text-emerald-400')}>{record.wins2v2 || '—'}</td>
            <td className={numCell(record.losses2v2, 'text-crimson-400')}>
              {record.losses2v2 || '—'}
            </td>
            <td className="py-2 pr-3 text-right">
              {record.games2v2 > 0 ? (
                <span className="text-xs font-semibold tabular-nums text-parch-100">
                  {formatPct(record.winRate2v2)}
                </span>
              ) : (
                <span className="text-xs text-parch-600">—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PlayerCards({filtered,matches,onSelect}:{
  filtered: DetailedRecord[];
  matches?: Match[];
  onSelect: (record:DetailedRecord)=>void;
}) {
  const dualByPlayer = useMemo(()=>dualControlStats(matches ?? []),[matches]);
  if(!filtered.length) return <p className="py-8 text-center text-parch-400">Игроков с таким именем нет</p>;
  return <div className="grid items-start gap-4 lg:grid-cols-2">
    {filtered.map((r)=>{
      const d=dualByPlayer.get(identityKey(r.name));
      return <button type="button" key={r.name} onClick={()=>onSelect(r)}
        aria-label={'Открыть профиль игрока '+r.name}
        className="group min-w-0 rounded-2xl border border-ink-500/80 bg-gradient-to-br from-ink-800 to-ink-950 p-3 text-left tabular-nums transition-colors hover:border-gold-400 focus-visible:outline-gold-300 sm:p-4">
        <span className="flex items-center gap-2.5">
          <Avatar name={r.name} image={r.image} size={44} rounded="rounded-xl"/>
          <span className="min-w-0 flex-1" style={{container:"player-name / inline-size"}}>
            <span className="block text-lg font-bold leading-tight text-parch-100 group-hover:text-gold-300 [overflow-wrap:anywhere]">{r.name}<PlayerBadges player={r} /></span>
            <span className="text-sm text-parch-400">Партий {r.games}</span>
          </span>
          <span className="text-right">
            <span className="block text-xl font-bold text-gold-300">{formatPct(r.winRate)}</span>
            <span className="block text-xs text-parch-400">Винрейт</span>
          </span>
        </span>
        <span className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-crimson-400/80">
          <span className="bg-emerald-400" style={{width:r.winRate*100+'%'}}/>
        </span>
        <span className="mt-1.5 flex flex-wrap justify-between gap-1 text-sm">
          <span className="text-emerald-400">Побед <b>{r.wins}</b></span>
          <span className="text-crimson-400">Поражений <b>{r.losses}</b></span>
        </span>
        <span className="mt-3 grid grid-cols-2 gap-2">
          {([['1 на 1',r.games1v1,r.winRate1v1],['2 на 2',r.games2v2,r.winRate2v2]] as const).map(([mode,n,wr],k)=>
            <span key={mode} className="flex flex-wrap items-center justify-between gap-x-2 rounded-lg border border-ink-600/70 bg-ink-950/60 px-2.5 py-2">
              <span className={'text-sm font-bold '+(k?'text-gold-300':'text-azure-400')}>{mode}</span>
              <span className="text-sm font-semibold text-parch-100">{n?formatPct(wr):'—'}</span>
              <span className="w-full text-xs text-parch-400">{n?'Партий '+n:'Нет игр'}</span>
            </span>)}
        </span>
        {d && <span className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-violet-400/30 bg-violet-400/10 px-2.5 py-2">
          <span className="text-sm font-bold text-violet-300">Двойной контроль</span>
          <span className="flex flex-wrap items-center gap-x-3 text-sm text-parch-200">
            <span>Партий {d.games}</span>
            <span aria-label={'Побед '+d.wins+', поражений '+(d.games-d.wins)}><b className="text-emerald-400">{d.wins}</b> : <b className="text-crimson-400">{d.games-d.wins}</b></span>
            <b className="text-violet-300">{formatPct(d.wins/d.games)}</b>
          </span>
        </span>}
      </button>;
    })}
  </div>;
}
