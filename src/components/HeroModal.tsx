'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { identityKey, mapKey } from '@/lib/normalize';
import { heroDetails, MODES, type HeroDetails } from '@/lib/hero-details';
import type { GameMode, HeroProfile, HeroTier, MapEntry, Match, OpponentStat, WinRecord } from '@/lib/types';
import { Avatar, Chip, WinRateBar, formatPct } from './ui';
import { HeroAvatar } from './hero-context';
import { PlayerAvatar, PlayerLink } from './player-context';
import { useFaqCounts } from './useFaqCounts';

/*
 * The context and the avatar live in ./hero-context so that the player modal
 * can use them without importing this file back.
 */
export { HeroAvatar, useHeroModal } from './hero-context';

/* ---------------------------------------------------------------------------
   Global hero modal.

   Every hero avatar in the app (hero tables, synergy lists, match history,
   tier list) is wrapped in <HeroAvatar>. Clicking it opens this modal with
   the full profile of the hero: tier, nemesis, favourite battlefield and the
   best duo it played in.
--------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------
   The modal itself
--------------------------------------------------------------------------- */

const TIER_STYLE: Record<HeroTier, { label: string; tone: 'gold' | 'emerald' | 'azure' | 'violet' | 'crimson' }> = {
  S: { label: 'S — легенда', tone: 'gold' },
  A: { label: 'A — сильный', tone: 'emerald' },
  B: { label: 'B — крепкий', tone: 'azure' },
  C: { label: 'C — средний', tone: 'violet' },
  D: { label: 'D — слабый', tone: 'crimson' },
};

export function HeroModal({
  profile,
  matches,
  maps: referenceMaps,
  onClose,
}: {
  profile: HeroProfile;
  matches: Match[];
  maps: MapEntry[];
  onClose: () => void;
}) {
  const details = useMemo(() => heroDetails(matches, profile.name), [matches, profile.name]);
  const tier = TIER_STYLE[profile.tier];
  const router = useRouter();
  const faqCounts = useFaqCounts();
  const faqCount = faqCounts.get(identityKey(profile.name)) ?? 0;

  return (
    <>
      <div className="modal-overlay bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className="modal-panel panel modal-animated"
        style={{maxWidth:'min(60rem, 100vw)', width:'min(100%, max(640px, 94vw))'}}
        role="dialog"
        aria-modal="true"
        aria-label={`${profile.name} — профиль героя`}
      >
        <header className="flex items-start gap-3 border-b border-ink-700 p-3 sm:p-5">
          <Avatar name={profile.name} image={profile.image} size={56} rounded="rounded-xl" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-[family-name:var(--font-display)] text-lg font-bold text-parch-100">
              {profile.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Chip tone={tier.tone}>{tier.label}</Chip>
              {profile.homebrew ? <Chip tone="violet">фан-персонаж</Chip> : null}
              <Chip tone="neutral">Всего игр · {profile.games}</Chip>
              <Chip tone="neutral">Общий винрейт · {formatPct(profile.winRate)}</Chip>
            </div>
          </div>
          <button className="btn btn-ghost px-2.5 py-1.5" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </header>

        <div className="space-y-4 p-3 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {MODES.map((mode) => (
              <ModeSummary key={mode} mode={mode} stats={details[mode]} />
            ))}
          </div>

          <HeroPlayerBreakdown details={details} />

          {/* A shortcut into the FAQ of this hero. */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost px-3 py-1.5 text-xs"
              onClick={() => router.push('/faq?hero=' + encodeURIComponent(profile.name))}
            >
              FAQ и разъяснения
            </button>
            {faqCount > 0 ? (
              <span className="text-xs text-parch-500">
                {faqCount} разъяснений на этом герое
              </span>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {MODES.map((mode) => {
              const duel = mode === '1v1';
              const worst = duel ? profile.worstEnemy1v1 : profile.worstEnemy2v2;
              const best = duel ? profile.bestVictim1v1 : profile.bestVictim2v2;
              const maps = details[mode].maps;
              const favorite = maps[0] && referenceMaps.find(
                (entry) => entry.mode === mode && mapKey(entry.name) === mapKey(maps[0].name),
              );
              return (
                <section key={mode} className="min-w-0 space-y-2">
                  <h4 className={`text-sm font-bold ${MODE_COLOR[mode]}`}>{MODE_LABEL[mode]}</h4>
                  {details[mode].games ? (
                    <>
                      <OpponentCard
                        title="Худший враг"
                        hint="Кто чаще всего обыгрывает этого героя"
                        opponent={worst}
                        sibling={best}
                        empty="Нет соперников с двумя матчами"
                      />
                      {best && best.name !== worst?.name ? (
                        <OpponentCard
                          title="Лучшая жертва"
                          hint="Кого этот герой обыгрывает чаще всего"
                          opponent={best}
                          sibling={worst}
                          empty="Нет соперников с двумя матчами"
                        />
                      ) : null}
                      <OpponentList opponents={duel ? profile.opponents1v1 : profile.opponents2v2} />
                      {maps.length > 0 ? (
                        <div className="rounded-lg border border-ink-700 bg-ink-900 p-3">
                          <p className="stat-label">Любимые поля</p>
                          <ol className="mt-2 space-y-1.5">
                            {maps.map((map, index) => (
                              <li key={map.name} className="flex items-center justify-between gap-3 text-xs">
                                {index === 0 && favorite?.image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={favorite.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                                ) : null}
                                <span className="min-w-0 flex-1 truncate text-parch-200" title={map.name}>
                                  {index === 0 && favorite ? favorite.name : map.name}
                                </span>
                                <span className="shrink-0 tabular-nums text-parch-400">Игр · {map.games}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      ) : null}
                    </>
                  ) : <p className="text-sm text-parch-400">Нет матчей</p>}
                  {!duel && details[mode].games > 0 ? (
                    <div className="rounded-lg border border-ink-700 bg-ink-900 p-3">
                      <p className="stat-label">Лучший союзник</p>
                      {profile.bestSynergy ? (
                        <div className="mt-2 flex items-center gap-3">
                          <span className="flex shrink-0 -space-x-2">
                            {profile.bestSynergy.members.map((member) => (
                              <HeroAvatar
                                key={member}
                                name={member}
                                size={32}
                                rounded="rounded-md"
                                className="rounded-md ring-2 ring-ink-900"
                              />
                            ))}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-parch-100">
                              {profile.bestSynergy.members.join(' + ')}
                            </p>
                            <p className="text-xs text-parch-500">
                              Игр вместе · {profile.bestSynergy.games} · Винрейт{' '}
                              <span className="font-semibold text-emerald-400">
                                {formatPct(profile.bestSynergy.winRate)}
                              </span>
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-parch-500">
                          Недостаточно совместных игр
                        </p>
                      )}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

const MODE_LABEL = { '1v1': '1 на 1', '2v2': '2 на 2' };
const MODE_COLOR = { '1v1': 'text-azure-400', '2v2': 'text-violet-400' };

function ModeSummary({ mode, stats }: { mode: GameMode; stats: HeroDetails[GameMode] }) {
  const leader = stats.players[0];
  return (
    <section className="min-w-0 rounded-xl border border-ink-700 bg-ink-900 p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className={`text-base font-bold ${MODE_COLOR[mode]}`}>{MODE_LABEL[mode]}</h4>
        {stats.games > 0 ? (
          <span className="text-xs text-parch-400" title="Доля матчей этого формата с участием героя">
            Пикрейт <b className="ml-1 tabular-nums text-parch-200">{formatPct(stats.pickRate)}</b>
          </span>
        ) : null}
      </div>
      {stats.games ? (
        <>
          <dl className="mt-3 grid grid-cols-[0.7fr_1fr_1.3fr_1.1fr] gap-1 text-center text-xs text-parch-400">
            <div><dt>Игр</dt><dd className="mt-1 text-lg font-bold text-parch-100">{stats.games}</dd></div>
            <div><dt>Побед</dt><dd className="mt-1 text-lg font-bold text-emerald-400">{stats.wins}</dd></div>
            <div><dt>Поражений</dt><dd className="mt-1 text-lg font-bold text-crimson-400">{stats.losses}</dd></div>
            <div><dt>Винрейт</dt><dd className="mt-1 text-lg font-bold text-gold-400">{formatPct(stats.winRate)}</dd></div>
          </dl>
          <WinRateBar value={stats.winRate} className="mt-2" />
          {leader ? (
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="shrink-0 text-parch-400">Лидер по играм</span>
              <PlayerAvatar name={leader.name} size={22} />
              <PlayerLink name={leader.name} className="truncate font-semibold text-parch-100" />
              <span className="ml-auto shrink-0 tabular-nums text-gold-300">Игр · {leader.byMode[mode].games}</span>
            </div>
          ) : null}
        </>
      ) : (
        <p className="py-4 text-sm text-parch-400">Нет матчей в этом формате</p>
      )}
    </section>
  );
}

function HeroPlayerBreakdown({ details }: { details: HeroDetails }) {
  const [filter, setFilter] = useState<GameMode | 'all'>('all');
  const [expanded, setExpanded] = useState(false);
  const players = filter === 'all' ? details.players : details[filter].players;
  const modes = filter === 'all' ? MODES : [filter];
  const columns = filter === 'all'
    ? 'md:grid-cols-[minmax(0,1fr)_1.35fr_1.35fr]'
    : 'md:grid-cols-[minmax(0,1fr)_2fr]';

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-parch-100">Игроки на этом герое</h4>
        <div role="group" aria-label="Формат матчей игроков" className="flex rounded-lg border border-ink-700 bg-ink-900 p-1">
          {(['all', ...MODES] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => { setFilter(value); setExpanded(false); }}
              className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold text-parch-400 hover:text-parch-100 aria-pressed:bg-ink-600 aria-pressed:text-parch-100"
            >
              {value === 'all' ? 'Сравнить' : MODE_LABEL[value]}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-ink-700 bg-ink-900">
        {players.length ? (
          <>
            <div aria-hidden className={`hidden items-center bg-ink-800/70 px-3 py-2 md:grid ${columns}`}>
              <span className="text-xs text-parch-400">По числу игр ↓</span>
              {modes.map((mode) => (
                <div key={mode} className="border-l border-ink-600 text-center">
                  <p className={`mb-1 text-sm font-bold ${MODE_COLOR[mode]}`}>{MODE_LABEL[mode]}</p>
                  <MetricLabels />
                </div>
              ))}
            </div>
            <ol className="divide-y divide-ink-700">
              {(expanded ? players : players.slice(0, 5)).map((player, index) => (
                <li key={player.key} className={`grid items-center gap-y-1 px-3 py-2.5 hover:bg-white/[0.03] ${columns}`}>
                  <div className="flex min-w-0 items-center gap-2 pr-2">
                    <span className={`rounded-md border px-1.5 py-0.5 text-xs font-bold tabular-nums ${rankBadgeClass(index)}`}>
                      #{index + 1}
                    </span>
                    <PlayerAvatar name={player.name} size={26} />
                    <PlayerLink name={player.name} className="truncate text-sm font-medium text-parch-100" />
                  </div>
                  <div className="ml-14 mt-1 md:hidden" aria-hidden><MetricLabels /></div>
                  {modes.map((mode) => (
                    <PlayerMetrics key={mode} mode={mode} record={player.byMode[mode]} />
                  ))}
                </li>
              ))}
            </ol>
            {players.length > 5 ? (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
                className="w-full cursor-pointer border-t border-ink-700 py-2.5 text-xs font-semibold text-gold-300 hover:bg-ink-800"
              >
                {expanded ? 'Свернуть до пяти игроков' : `Показать всех игроков (${players.length})`}
              </button>
            ) : null}
          </>
        ) : (
          <p className="p-4 text-center text-sm text-parch-400">Нет данных об игроках в этом формате</p>
        )}
      </div>
    </section>
  );
}

const metricGrid = 'grid grid-cols-[0.8fr_0.9fr_1fr_1.4fr] items-center text-center';

function MetricLabels() {
  return (
    <div className={`${metricGrid} text-[0.7rem] text-parch-400`}>
      <span>Игр</span><span>Побед</span><span>Пораж.</span><span>Винрейт</span>
    </div>
  );
}

function PlayerMetrics({ mode, record }: { mode: GameMode; record: WinRecord }) {
  return (
    <div className="flex items-center text-xs font-semibold tabular-nums md:border-l md:border-ink-700 md:text-sm">
      <span className={`w-14 md:sr-only ${MODE_COLOR[mode]}`}>{MODE_LABEL[mode]}</span>
      {record.games ? (
        <div className={`${metricGrid} flex-1`}>
          <span><span className="sr-only">Игр </span>{record.games}</span>
          <span className="text-emerald-400"><span className="sr-only">Побед </span>{record.wins}</span>
          <span className="text-crimson-400"><span className="sr-only">Поражений </span>{record.losses}</span>
          <span className={`mx-auto min-w-14 rounded-md border py-1 text-xs font-bold sm:min-w-16 ${winRateToneClass(record.winRate)}`}>
            <span className="sr-only">Винрейт </span>{formatPct(record.winRate)}
          </span>
        </div>
      ) : (
        <span className="flex-1 text-center text-parch-500" title="Нет матчей">
          <span aria-hidden>—</span><span className="sr-only">Нет матчей</span>
        </span>
      )}
    </div>
  );
}

function OpponentList({ opponents }: { opponents: OpponentStat[] }) {
  if (!opponents.length) return null;
  return (
    <details className="rounded-lg border border-ink-700 bg-ink-900 p-3">
      <summary className="cursor-pointer text-xs font-semibold text-parch-300">
        Все соперники ({opponents.length})
      </summary>
      <div className="mt-3 max-h-64 overflow-y-auto">
        <table className="w-full text-right text-xs tabular-nums">
          <thead className="text-parch-400">
            <tr>
              <th className="text-left">Соперник</th>
              <th>Игр</th><th>Побед</th><th>Винрейт</th>
            </tr>
          </thead>
          <tbody>
            {opponents.map((opponent) => (
              <tr key={opponent.name} className="border-t border-ink-700">
                <td className="py-1.5 pr-1 text-left break-words">{opponent.name}</td>
                <td>{opponent.games}</td>
                <td className="text-emerald-400">{opponent.wins}</td>
                <td className={opponent.winRate >= 0.5 ? 'text-emerald-400' : 'text-crimson-400'}>
                  {formatPct(opponent.winRate)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * Rank badge styling: gold for the leader, silver for the runner-up, bronze
 * for the third place, neutral for the rest.
 */
function rankBadgeClass(rank: number): string {
  if (rank === 0) return 'border-gold-500/40 bg-gold-500/15 text-gold-300';
  if (rank === 1) return 'border-slate-400/30 bg-slate-400/10 text-slate-300';
  if (rank === 2) return 'border-orange-600/40 bg-orange-600/15 text-orange-300';
  return 'border-white/10 bg-white/5 text-parch-500';
}

/**
 * Winrate tone: emerald from 60 %, amber from 45 %, rose below that.
 */
function winRateToneClass(winRate: number): string {
  if (winRate >= 0.6) return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
  if (winRate >= 0.45) return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  return 'border-rose-500/30 bg-rose-500/15 text-rose-300';
}

/**
 * One nemesis / best-victim block.
 *
 * `sibling` is the opposite slot of the same mode (the best victim for a
 * nemesis card and vice versa). When both resolve to the same character the
 * hero has only one qualified opponent, and the card says so instead of
 * pretending there are two.
 */
function OpponentCard({
  title,
  hint,
  opponent,
  sibling,
  empty,
}: {
  title: string;
  hint: string;
  opponent: OpponentStat | null;
  sibling?: OpponentStat | null;
  empty: string;
}) {
  const isOnlyOpponent = Boolean(opponent && sibling && opponent.name === sibling.name);

  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900 p-3">
      <p className="stat-label" title={hint}>
        {title}
      </p>
      {opponent ? (
        <>
          <div className="mt-2 flex items-center gap-3">
            <HeroAvatar name={opponent.name} image={opponent.image} size={32} rounded="rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-parch-100">{opponent.name}</p>
              <p className="text-xs text-parch-500">
                Игр · {opponent.games} · Побед · {opponent.wins}
              </p>
            </div>
            <span
              className={`text-sm font-bold tabular-nums ${
                opponent.winRate >= 0.5 ? 'text-emerald-400' : 'text-crimson-400'
              }`}
            >
              {formatPct(opponent.winRate)}
            </span>
          </div>
          {isOnlyOpponent ? (
            <p className="mt-2 text-[0.7rem] leading-snug text-parch-500">
              Единственный соперник с достаточной выборкой — отдельного «худшего врага» и
              «лучшей жертвы» в этом режиме нет.
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-xs text-parch-500">{empty}</p>
      )}
    </div>
  );
}
