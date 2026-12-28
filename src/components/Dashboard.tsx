'use client';

import { useMemo, useState } from 'react';
import { MatchesTimeline } from './MatchesTimeline';
import { WinRateRanking } from './charts';
import { EntityTable } from './EntityTable';
import { PlayerBadges } from './PlayerAwards';
import { leadingPair, pairThresholds, type PairThreshold } from '@/lib/player-awards';
import { LatestMatches } from './LatestMatches';
import { HeroAvatar } from './HeroModal';
import { PlayerAvatar, PlayerLink } from './PlayerModal';
import {
  Avatar,
  Chip,
  EmptyState,
  MapArt,
  MiniStat,
  Panel,
  SplitBar,
  StatCard,
  Switch,
  WinRateBar,
  formatDate,
  formatPct,
} from './ui';
import { isHomebrew, mapKey } from '@/lib/normalize';
import { matchRecency } from '@/lib/results';
import {
  MIN_GAMES_FOR_HERO_RATE,
  MIN_GAMES_FOR_PLAYER_RATE,
  computeStats,
} from '@/lib/stats';
import { UNSPECIFIED_MAP, type AppData, type Match, type PairSynergy } from '@/lib/types';

type Tab = 'overview' | 'players' | 'heroes' | 'pairs' | 'maps';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Обзор' },
  { id: 'players', label: 'Игроки' },
  { id: 'heroes', label: 'Герои' },
  { id: 'pairs', label: 'Пары · 2 vs 2' },
  { id: 'maps', label: 'Поля боя' },
];

const AZURE = 'var(--color-azure-400)';
const VIOLET = 'var(--color-violet-400)';
const GOLD = 'var(--color-gold-400)';

export function Dashboard({ data }: { data: AppData }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [hideFan, setHideFan] = useState(false);
  const { reference, meta } = data;

  /**
   * The statistics engine is a pure function, so hiding homebrew characters
   * simply recomputes them in the browser — every hero-derived widget updates
   * immediately, without a round trip to the server.
   */
  const stats = useMemo(() => {
    if (!hideFan) return data.stats;
    const filtered = computeStats(data.matches, data.reference, {
      excludeHeroes: (hero) => isHomebrew(hero),
      rejectedRows: data.stats.rejectedRows,
    });
    /*
     * The self-check describes the underlying history, not the filter, so it
     * survives a filter change — the curated cross-check is not recomputed in
     * the browser.
     */
    filtered.consistency = data.stats.consistency;
    return filtered;
  }, [hideFan, data]);

  const fanCount = useMemo(
    () => data.reference.heroes.filter((h) => h.homebrew).length,
    [data.reference.heroes],
  );

  const sourceLabel =
    meta.source === 'api'
      ? 'Google Sheets API'
      : meta.source === 'public'
        ? 'Публичный CSV'
        : 'Демо-снимок';

  return (
    <div className="space-y-6">
      <DashboardHeader
        meta={meta}
        sourceLabel={sourceLabel}
        stats={stats}
        hideFan={hideFan}
        onToggleFan={() => setHideFan((v) => !v)}
        fanCount={fanCount}
      />

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-ink-700 bg-ink-900/60 p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            className="tab-btn flex-1"
            data-active={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? <Overview data={data} stats={stats} /> : null}
      {tab === 'players' ? (
        <Panel
          title="Игроки"
          subtitle="Нажмите на карточку, чтобы открыть профиль игрока"
        >
          <EntityTable
            records={stats.players}
            matches={data.matches}
            kind="player"
            emptyMessage="Нет данных об игроках"
          />
        </Panel>
      ) : null}
      {tab === 'heroes' ? (
        <Panel
          title="Герои"
          subtitle={`Всего в базе: ${reference.heroes.length} · фан-персонажей: ${fanCount}`}
        >
          <EntityTable
            records={stats.heroes}
            kind="hero"
            layout="split"
            emptyMessage={
              hideFan
                ? 'Фан-персонажи скрыты — в базе не осталось героев'
                : 'Нет данных о героях'
            }
          />
        </Panel>
      ) : null}
      {tab === 'pairs' ? <PairsPanel data={data} stats={stats} /> : null}
      {tab === 'maps' ? <MapsPanel data={data} stats={stats} /> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function DashboardHeader({
  meta,
  sourceLabel,
  stats,
  hideFan,
  onToggleFan,
  fanCount,
}: {
  meta: AppData['meta'];
  sourceLabel: string;
  stats: AppData['stats'];
  hideFan: boolean;
  onToggleFan: () => void;
  fanCount: number;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-wide text-parch-100 sm:text-3xl">
          Статистика матчей <span className="text-gold-500">Unmatched</span>
        </h1>
        <p className="mt-1 text-sm text-parch-500">
          {stats.totals.validMatches} матчей учтено
          {stats.totals.firstMatch
            ? ` · период ${formatDate(stats.totals.firstMatch)} — ${formatDate(stats.totals.lastMatch)}`
            : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Switch
          checked={hideFan}
          onChange={onToggleFan}
          label="Скрыть фан-героев"
          description={`Скрыть ${fanCount} фан-персонажей из статистики героев`}
        />
        <Chip tone="gold">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: 'currentColor' }}
          />
          {sourceLabel}
        </Chip>
        <Chip tone="azure" title="Приложение только читает таблицу и ничего в неё не записывает">
          ◉ Только чтение
        </Chip>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Overview({ data, stats }: { data: AppData; stats: AppData['stats'] }) {
  const bestHeroPair = stats.bestHeroSynergy[0] ?? null;
  const [threshold, setThreshold] = useState<PairThreshold>(3);
  const bestPlayerPair = leadingPair(stats.playerSynergies, threshold);

  // "Самый активный игрок" — most games played.
  const mostActive = stats.players[0] ?? null;
  // "Лучший игрок по винрейту" — the win-rate leaderboard already applies the
  // minimum-games threshold.
  const bestPlayer = stats.playerLeaders[0] ?? null;

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4 max-sm:[&>div]:p-3 max-sm:[&>div]:[overflow-wrap:anywhere]">
        {/* Total matches, split by mode */}
        <StatCard
          label="Всего матчей"
          value={stats.totals.validMatches}
          accent="gold"
        >
          <div className="mt-2">
            <SplitBar
              segments={[
                { label: '1 vs 1', value: stats.totals.modes['1v1'], color: AZURE },
                { label: '2 vs 2', value: stats.totals.modes['2v2'], color: VIOLET },
              ]}
            />
          </div>
        </StatCard>

        {/* Replaces the old "общий винрейт" card, which was always ~50 %. */}
        <StatCard
          label="Самый активный игрок"
          value={mostActive ? <span className="block" style={{container:"player-name / inline-size"}}><PlayerLink name={mostActive.name} /><PlayerBadges player={mostActive} /></span> : '—'}
          sub={mostActive ? `${mostActive.games} матчей · винрейт ${formatPct(mostActive.winRate)}` : undefined}
          accent="violet"
        >
          {mostActive && mostActive.topHeroes.length > 0 ? (
            <div className="mt-2">
              <p className="stat-label">Топ-3 героя</p>
              <ul className="mt-1 space-y-1">
                {mostActive.topHeroes.slice(0, 3).map((hero) => (
                  <li key={hero.name} className="flex items-center gap-2">
                    <HeroAvatar name={hero.name} size={22} rounded="rounded-md" />
                    <span className="min-w-0 flex-1 truncate text-sm text-parch-200">
                      {hero.name}
                    </span>
                    <span className="shrink-0 text-sm tabular-nums text-parch-400">
                      {hero.games} игр
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </StatCard>

        <StatCard
          label="Лучший игрок по винрейту"
          value={bestPlayer ? <span className="block" style={{container:"player-name / inline-size"}}><PlayerLink name={bestPlayer.name} /><PlayerBadges player={bestPlayer} /></span> : '—'}
          sub={
            bestPlayer
              ? `винрейт ${formatPct(bestPlayer.winRate)} · ${bestPlayer.games} матчей`
              : undefined
          }
          accent="emerald"
        >
          {bestPlayer ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <ModeSplit
                label="1 vs 1"
                games={bestPlayer.games1v1}
                winRate={bestPlayer.winRate1v1}
                color={AZURE}
              />
              <ModeSplit
                label="2 vs 2"
                games={bestPlayer.games2v2}
                winRate={bestPlayer.winRate2v2}
                color={GOLD}
              />
            </div>
          ) : null}
        </StatCard>

        {/*
            The old subtitle repeated the two mode boxes word for word, so the
            total moved into a small pill next to the hero's name.
        */}
        <StatCard
          label="Самый частый герой"
          value={
            stats.mostPlayedHero ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans">
                <span>{stats.mostPlayedHero.name}</span>
                <Chip tone="violet" title="Всего матчей за всю историю">
                  Всего {stats.mostPlayedHero.games} матчей
                </Chip>
              </span>
            ) : (
              '—'
            )
          }
          accent="violet"
        >
          {stats.mostPlayedHero ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <ModeSplit
                label="1 vs 1"
                games={stats.mostPlayedHero.games1v1}
                winRate={stats.mostPlayedHero.winRate1v1}
                color={AZURE}
              />
              <ModeSplit
                label="2 vs 2"
                games={stats.mostPlayedHero.games2v2}
                winRate={stats.mostPlayedHero.winRate2v2}
                color={GOLD}
              />
            </div>
          ) : null}
        </StatCard>

      </div>

      <LatestMatches data={data} />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4 max-sm:[&>div]:p-3 max-sm:[&>div]:[overflow-wrap:anywhere]">
        <StatCard
          className="col-span-2 xl:col-span-1"
          label="Самое популярное поле"
          value={stats.mostPopularMap?.name ?? '—'}
          sub={stats.mostPopularMap ? `${stats.mostPopularMap.games} матчей` : undefined}
          accent="azure"
        >
          {stats.mostPopularMap?.image ? (
            <div className="mt-2">
              <MapArt
                name={stats.mostPopularMap.name}
                image={stats.mostPopularMap.image}
                className="h-20 w-full"
                rounded="rounded-lg"
              />
            </div>
          ) : null}
          {stats.mostPopularMap?.topWinningHero ? (
            <div
              className="mt-2 flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5"
              title="Герой, который выигрывает на этом поле чаще всего"
            >
              <HeroAvatar
                name={stats.mostPopularMap.topWinningHero.name}
                size={24}
                rounded="rounded-md"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-parch-300">
                {stats.mostPopularMap.topWinningHero.name}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-parch-500">
                {stats.mostPopularMap.topWinningHero.wins}/
                {stats.mostPopularMap.topWinningHero.games}
              </span>
            </div>
          ) : null}
        </StatCard>

        {/*
            Players and heroes in one card. The headline number and the
            subtitle are gone: they repeated the first two tiles exactly.
        */}
        <StatCard
          label="Уникальные игроки и герои"
          value={null}
          accent="gold"
          className="col-span-2 xl:col-span-3"
        >
          <div className="mt-1 grid flex-1 grid-cols-2 auto-rows-fr gap-1.5 sm:grid-cols-3 sm:gap-2 xl:grid-cols-6">
            <MiniStat
              stacked
              roomy
              label="Уникальных игроков"
              value={stats.totals.uniquePlayers}
              tone="text-gold-400"
              hint="Разных имён игроков за всю историю матчей"
            />
            <MiniStat
              stacked
              roomy
              label="Официальные герои"
              value={stats.heroBreakdown.official}
              hint="Персонажи без пометки «(фан)»"
            />
            <MiniStat
              stacked
              roomy
              label="Фан-персонажи"
              value={stats.heroBreakdown.homebrew}
              tone="text-violet-400"
              hint="Персонажи с пометкой «(фан)»"
            />
            <MiniStat
              stacked
              roomy
              label="Матчей с официальными"
              value={stats.heroBreakdown.officialMatches}
              tone="text-azure-400"
              hint="Матчи, где участвовал хотя бы один официальный герой"
            />
            <MiniStat
              stacked
              roomy
              label="Матчей с фан-героями"
              value={stats.heroBreakdown.homebrewMatches}
              tone="text-violet-400"
              hint="Матчи, где участвовал хотя бы один фан-герой"
            />
            <MiniStat
              stacked
              roomy
              label="Всего матчей"
              value={stats.totals.validMatches}
              hint="Учитываются только структурно корректные строки"
            />
          </div>
        </StatCard>
      </div>

      <TopMapsSection stats={stats} />

      {/* Best pair callouts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SynergyCallout
          title="Лучшая синергия героев · 2 vs 2"
          pair={bestHeroPair}
          images={Object.fromEntries(
            data.reference.heroes.map((h) => [h.name, h.image ?? null]),
          )}
        />
        <SynergyCallout
          title="Лучшая синергия игроков · 2 vs 2"
          pair={bestPlayerPair}
          selection={{threshold, setThreshold}}
          images={Object.fromEntries(
            data.reference.players.map((p) => [p.name, p.image ?? null]),
          )}
        />
      </div>

      <MatchesTimeline data={stats.timeline} />

      {/* Rankings */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Топ героев по винрейту"
          subtitle={`Минимум ${MIN_GAMES_FOR_HERO_RATE} матчей на героя`}
          action={<Chip tone="gold">Топ-10</Chip>}
        >
          <WinRateRanking
            data={stats.heroLeaders.map((h) => ({
              name: h.name,
              winRate: h.winRate,
              games: h.games,
            }))}
          />
        </Panel>
        <Panel
          title="Топ игроков по винрейту"
          subtitle={`Минимум ${MIN_GAMES_FOR_PLAYER_RATE} матчей на игрока`}
          action={<Chip tone="gold">Топ-10</Chip>}
        >
          <WinRateRanking
            data={stats.playerLeaders.map((p) => ({
              name: p.name,
              winRate: p.winRate,
              games: p.games,
            }))}
          />
        </Panel>
      </div>

      {/* Recent matches — the map popularity chart was replaced by this feed */}
      <Panel
        title="Последние матчи"
        subtitle="Новейшие записи в таблице: режим, дата, игроки с героями и поле боя"
        action={<Chip tone="gold">{stats.totals.validMatches} всего</Chip>}
      >
        <RecentMatches data={data} limit={14} />
      </Panel>

      <DataQualityPanel stats={stats} />
    </div>
  );
}

/** One mode block inside a stat card: games + win rate for 1 vs 1 or 2 vs 2. */
function ModeSplit({
  label,
  games,
  winRate,
  color,
}: {
  label: string;
  games: number;
  winRate: number;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-2 max-sm:px-1.5 max-sm:py-1.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-parch-400">
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        {label}
      </p>
      <p className="mt-1 text-base font-bold tabular-nums text-parch-100 max-sm:text-sm">{games} игр</p>
      <p className="mt-0.5 text-sm tabular-nums max-sm:text-xs" style={{ color }}>
        винрейт {formatPct(winRate)}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * Top 3 battlefields of all time.
 *
 * The artwork comes from the IMAGES tab (Тип = "Map"). Battlefields without a
 * picture yet fall back to a generated gradient, so the block never looks
 * empty and starts showing the real board as soon as the URL is added.
 */
function TopMapsSection({ stats }: { stats: AppData['stats'] }) {
  const top = stats.maps.slice(0, 3);
  if (top.length === 0) return null;

  return (
    <Panel
      title="Топ-3 поля за всю историю"
      subtitle="Самые сыгранные поля боя — картинки берутся из вкладки IMAGES"
      action={<Chip tone="gold">Все годы</Chip>}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {top.map((map, index) => (
          <div
            key={map.name}
            className="group relative isolate flex min-h-[230px] flex-col justify-between overflow-hidden rounded-xl border border-ink-700"
          >
            <MapArt
              name={map.name}
              image={map.image}
              position="absolute"
              className="inset-0 -z-10 h-full w-full transition-transform duration-700 group-hover:scale-105"
              rounded="rounded-xl"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950 via-ink-950/35 to-ink-950/5" />

            <div className="flex items-start justify-between p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-500/50 bg-ink-950/70 font-[family-name:var(--font-display)] text-lg font-bold text-gold-300 backdrop-blur">
                {index + 1}
              </span>
              <Chip tone="gold">{map.matches} матчей</Chip>
            </div>

            <div className="p-4">
              <h3 className="text-lg font-bold leading-tight tracking-tight text-parch-100 drop-shadow">
                {map.name}
              </h3>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                {map.topHero ? (
                  <span
                    className="flex items-center gap-1.5 rounded-full bg-ink-950/70 px-2 py-1"
                    title={`Самый частый герой на этом поле: ${map.topHero.games} игр`}
                  >
                    <HeroAvatar name={map.topHero.name} size={20} rounded="rounded-full" />
                    <span className="text-parch-200">{map.topHero.name}</span>
                    <span className="tabular-nums text-parch-500">{map.topHero.games}</span>
                  </span>
                ) : null}
                {map.topPlayer ? (
                  <span
                    className="flex items-center gap-1.5 rounded-full bg-ink-950/70 px-2 py-1"
                    title={`Лучший игрок на этом поле: ${map.topPlayer.wins} побед из ${map.topPlayer.games}`}
                  >
                    <PlayerAvatar name={map.topPlayer.name} size={20} rounded="rounded-full" />
                    <PlayerLink name={map.topPlayer.name} className="text-parch-200" />
                    <span className="tabular-nums text-parch-500">
                      {map.topPlayer.wins}/{map.topPlayer.games}
                    </span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */

function SynergyCallout({
  selection,
  title,
  pair,
  images,
}: {
  title: string;
  selection?: { threshold: PairThreshold; setThreshold: (value: PairThreshold) => void };
  pair: PairSynergy | null;
  images: Record<string, string | null>;
}) {
  const MemberAvatar = selection ? PlayerAvatar : HeroAvatar;
  return (
    <Panel title={title} subtitle={selection?.threshold === 'max'
      ? 'Больше всего совместных партий. При равенстве решает винрейт'
      : 'Лучший винрейт · минимум партий — ' + (selection?.threshold ?? 3)}>
      {selection && (
        <div className="mb-4 grid grid-cols-[1fr_1fr_1fr_auto] gap-1 rounded-lg bg-ink-950/70 p-1" role="group" aria-label="Совместные партии игроков">
          {pairThresholds.map(value => (
            <button key={value} type="button" aria-pressed={selection.threshold === value}
              onClick={() => selection.setThreshold(value)}
              className="rounded-md border border-transparent px-1 py-2 text-xs font-semibold whitespace-nowrap text-parch-300 hover:text-gold-300 aria-pressed:border-gold-400/40 aria-pressed:bg-gold-400/15 aria-pressed:text-gold-300 sm:px-3">
              {value === 'max' ? 'Максимум' : 'От ' + value}
            </button>
          ))}
        </div>
      )}
      {!pair ? (
        <EmptyState message="Недостаточно данных для расчёта синергий" />
      ) : (
        <div className="flex items-center gap-4">
          <div className="flex -space-x-3">
            {pair.members.map((name) => (
              <MemberAvatar
                key={name}
                name={name}
                image={images[name] ?? null}
                size={54}
                rounded="rounded-xl ring-2 ring-ink-850"
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <p className="[overflow-wrap:anywhere] font-[family-name:var(--font-display)] text-base font-bold text-parch-100 sm:text-lg">
              {selection ? <><PlayerLink name={pair.members[0]} /> + <PlayerLink name={pair.members[1]} /></> : pair.members.join(' + ')}
            </p>
            <p className="mt-0.5 text-xs text-parch-500">
              Совместных партий {pair.games} · Побед {pair.wins}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <WinRateBar value={pair.winRate} className="flex-1" />
              <span className="text-sm font-bold text-gold-400">{formatPct(pair.winRate)}</span>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */

function PairsPanel({ data, stats }: { data: AppData; stats: AppData['stats'] }) {
  const heroImages = Object.fromEntries(data.reference.heroes.map((h) => [h.name, h.image ?? null]));
  const playerImages = Object.fromEntries(data.reference.players.map((p) => [p.name, p.image ?? null]));

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel
        title="Синергия героев · 2 vs 2"
        subtitle="Обе играли в одной команде. Винрейт считается по матчам пары"
      >
        <SynergyTable pairs={stats.bestHeroSynergy} images={heroImages} />
      </Panel>
      <Panel
        title="Синергия игроков · 2 vs 2"
        subtitle="Оба игрока были в одной команде"
      >
        <SynergyTable pairs={stats.bestPlayerSynergy} images={playerImages} kind="player" />
      </Panel>

      <Panel
        title="Любимые связки игрок + герой"
        subtitle="Самые частые сочетания за всю историю"
        className="xl:col-span-2"
      >
        {stats.favouriteCombos.length === 0 ? (
          <EmptyState message="Нет данных" />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {stats.favouriteCombos.map((combo) => (
              <div
                key={`${combo.player}|${combo.hero}`}
                className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2"
              >
                <PlayerAvatar
                  name={combo.player}
                  image={playerImages[combo.player] ?? null}
                  size={28}
                />
                <PlayerLink
                  name={combo.player}
                  className="min-w-0 flex-1 truncate text-sm text-parch-100"
                />
                <span className="text-parch-600">›</span>
                <Avatar name={combo.hero} image={heroImages[combo.hero] ?? null} size={28} />
                <span className="min-w-0 flex-1 truncate text-sm text-parch-300">{combo.hero}</span>
                <Chip tone={combo.winRate >= 0.5 ? 'emerald' : 'crimson'}>
                  {combo.games} · {formatPct(combo.winRate, 0)}
                </Chip>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Очные противостояния"
        subtitle="Кто кого чаще обыгрывал"
        className="xl:col-span-2"
      >
        {stats.headToHead.length === 0 ? (
          <EmptyState message="Нет данных" />
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left">
                  <th className="stat-label py-2 pr-3">Соперники</th>
                  <th className="stat-label py-2 pr-3 text-right">Матчей</th>
                  <th className="stat-label py-2 pr-3 text-right">Баланс</th>
                </tr>
              </thead>
              <tbody>
                {stats.headToHead.map((h) => (
                  <tr key={`${h.a}|${h.b}`} className="border-b border-ink-800/70">
                    <td className="py-2 pr-3 text-parch-100">
                      <PlayerLink name={h.a} />{' '}
                      <span className="text-parch-600">против</span> <PlayerLink name={h.b} />
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-300">{h.games}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      <span className="text-emerald-400">{h.winsA}</span>
                      <span className="text-parch-600"> : </span>
                      <span className="text-crimson-400">{h.winsB}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function SynergyTable({
  pairs,
  images,
  kind = 'hero',
}: {
  pairs: PairSynergy[];
  images: Record<string, string | null>;
  kind?: 'hero' | 'player';
}) {
  if (pairs.length === 0) {
    return <EmptyState message="Недостаточно данных для расчёта синергий" />;
  }
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[520px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-ink-700 text-left">
            <th className="stat-label py-2 pr-3">#</th>
            <th className="stat-label py-2 pr-3">Пара</th>
            <th className="stat-label py-2 pr-3 text-right">Матчей</th>
            <th className="stat-label py-2 pr-3 text-right">Побед</th>
            <th className="stat-label w-36 py-2 pr-3">Винрейт</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((pair, index) => (
            <tr key={pair.key} className="border-b border-ink-800/70">
              <td className="py-2 pr-3 text-xs text-parch-600">{index + 1}</td>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <span className="flex -space-x-2">
                    {pair.members.map((name) =>
                      kind === 'player' ? (
                        <PlayerAvatar
                          key={name}
                          name={name}
                          image={images[name] ?? null}
                          size={24}
                          rounded="rounded-md ring-2 ring-ink-850"
                        />
                      ) : (
                        <HeroAvatar
                          key={name}
                          name={name}
                          image={images[name] ?? null}
                          size={24}
                          rounded="rounded-md ring-2 ring-ink-850"
                        />
                      ),
                    )}
                  </span>
                  {kind === 'player' ? (
                    <span className="text-parch-100">
                      {pair.members.map((member, index) => (
                        <span key={member}>
                          <PlayerLink name={member} />
                          {index < pair.members.length - 1 ? ' + ' : ''}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="text-parch-100">{pair.members.join(' + ')}</span>
                  )}
                </div>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums text-parch-300">{pair.games}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-emerald-400">{pair.wins}</td>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <WinRateBar value={pair.winRate} className="flex-1" />
                  <span className="w-12 text-right text-xs font-semibold tabular-nums text-parch-100">
                    {formatPct(pair.winRate)}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function MapsPanel({ data, stats }: { data: AppData; stats: AppData['stats'] }) {
  const counts = stats.maps;
  const totalWithMap = counts.reduce((sum, c) => sum + c.matches, 0);
  const totalMatches = data.matches.filter((m) => m.valid).length;
  const unmapped = stats.totals.unmappedMatches;

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Panel
        title="Рейтинг полей боя"
        subtitle={`${totalWithMap} из ${totalMatches} матчей имеют записанное поле`}
        className="xl:col-span-2"
      >
        {counts.length === 0 ? (
          <EmptyState message="Ни в одном матче не указано поле боя" />
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left">
                  <th className="stat-label py-2 pr-3">#</th>
                  <th className="stat-label py-2 pr-3">Поле</th>
                  <th className="stat-label py-2 pr-3 text-right">Матчей</th>
                  <th className="stat-label py-2 pr-3 text-right">Доля</th>
                  <th className="stat-label py-2 pr-3 text-right">Винрейт</th>
                  <th className="stat-label py-2 pr-3">Топ-герой</th>
                  <th className="stat-label py-2 pr-3">Топ-победитель</th>
                </tr>
              </thead>
              <tbody>
                {counts.map((entry, index) => (
                  <tr key={entry.name} className="border-b border-ink-800/70">
                    <td className="py-2 pr-3 text-xs text-parch-600">{index + 1}</td>
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-2">
                        <MapArt
                          name={entry.name}
                          image={entry.image}
                          className="h-8 w-8 shrink-0"
                          rounded="rounded-md"
                        />
                        <span className="text-parch-100">{entry.name}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-300">
                      {entry.matches}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-500">
                      {totalMatches > 0 ? formatPct(entry.matches / totalMatches, 0) : '—'}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-300">
                      {entry.games > 0 ? formatPct(entry.winRate) : '—'}
                    </td>
                    <td className="py-2 pr-3">
                      {entry.topHero ? (
                        <span className="flex items-center gap-2">
                          <HeroAvatar name={entry.topHero.name} size={22} />
                          <span className="text-xs text-parch-300">{entry.topHero.name}</span>
                          <span className="text-xs text-parch-600">{entry.topHero.games}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-parch-600">—</span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {entry.topPlayer ? (
                        <span className="flex items-center gap-2">
                          <PlayerAvatar name={entry.topPlayer.name} size={22} />
                          <span className="text-xs text-parch-300">{entry.topPlayer.name}</span>
                          <span className="text-xs text-parch-600">
                            {entry.topPlayer.wins}/{entry.topPlayer.games}
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs text-parch-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="space-y-4">
        <Panel
          title="Последние матчи"
          subtitle="Новейшие записи: режим, игроки, герои и поле боя"
        >
          <RecentMatches data={data} limit={8} />
        </Panel>

        {unmapped > 0 ? (
          <Panel title="Без поля боя" subtitle="Матчи, где поле не было записано">
            <p className="text-sm text-parch-300">
              <b className="text-gold-400">{unmapped}</b> матчей были записаны без выбора поля
              боя. Они учтены в общей статистике, игроках, героях и активности, но{' '}
              <b>исключены</b> из рейтинга полей и графика популярности — иначе пустая категория
              опережала бы каждое реальное поле.
            </p>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * Surfaces the rows that could not be counted and the result of the
 * aggregation self-check, so the table can be cleaned up instead of silently
 * losing games.
 */
function DataQualityPanel({ stats }: { stats: AppData['stats'] }) {
  const hasIssues = stats.rejectedRows.length > 0;
  const consistency = stats.consistency;
  const heroMismatches = consistency.crossCheck.heroes.mismatches;
  const playerMismatches = consistency.crossCheck.players.mismatches;
  const { available, rowDifferences } = consistency.crossCheck;
  const hasConsistencyIssues =
    !consistency.heroTotalsOk || heroMismatches.length > 0 || playerMismatches.length > 0 ||
    rowDifferences.length > 0;
  const status = hasConsistencyIssues || hasIssues ? 'Нужна проверка'
    : available ? 'Всё сходится' : 'Сверка недоступна';

  return (
    <Panel
      title="Качество данных"
      subtitle="Проверка агрегации и строки, обработанные особым образом"
      action={<Chip tone={hasConsistencyIssues || hasIssues ? 'crimson' : available ? 'emerald' : 'neutral'}>
        {status}
      </Chip>}
    >
      <div className="space-y-4 text-sm">
        {/* Self-check of the aggregation */}
        <div>
          <p className="stat-label mb-2">Сверка агрегации</p>
          <ul className="space-y-1.5">
            <li className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs">
              {consistency.heroTotalsOk ? (
                <Chip tone="emerald">суммы сходятся</Chip>
              ) : (
                <Chip tone="crimson">расхождение</Chip>
              )}
              <span className="text-parch-300">
                Всего героев = их игры в 1 vs 1 + игры в 2 vs 2
                {consistency.heroTotalsOk
                  ? ' — проверено для каждого героя.'
                  : ` — нарушений: ${consistency.heroTotalViolations.length}.`}
              </span>
            </li>

            {available ? (
              <>
                <li className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs">
                  {heroMismatches.length === 0 ? (
                    <Chip tone="emerald">герои совпадают</Chip>
                  ) : (
                    <Chip tone="crimson">расхождение</Chip>
                  )}
                  <span className="text-parch-300">
                    Сверка со сводными листами «Матчи 1 на 1» и «Матчи 2 на 2»:{' '}
                    {consistency.crossCheck.heroes.sheet} и {consistency.crossCheck.heroes.app}{' '}
                    вхождений героев
                    {heroMismatches.length > 0
                      ? ` — расхождений: ${heroMismatches.length}.`
                      : ' — расхождений нет.'}
                  </span>
                </li>
                <li className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs">
                  {playerMismatches.length === 0 ? (
                    <Chip tone="emerald">игроки совпадают</Chip>
                  ) : (
                    <Chip tone="crimson">расхождение</Chip>
                  )}
                  <span className="text-parch-300">
                    Сверка игроков со сводными листами:{' '}
                    {consistency.crossCheck.players.sheet} и{' '}
                    {consistency.crossCheck.players.app} игровых мест
                    {playerMismatches.length > 0
                      ? ` — расхождений: ${playerMismatches.length}.`
                      : ' — расхождений нет.'}
                  </span>
                </li>
                {rowDifferences.length > 0 && (
                  <li className="rounded-lg border border-crimson-600/30 bg-ink-900 p-3 text-xs">
                    <details>
                      <summary className="cursor-pointer font-semibold text-crimson-400">
                        Матчи без совпадения по составу ({rowDifferences.length})
                      </summary>
                      <p className="mt-2 text-parch-400">
                        Сравниваем режим, игроков и героев по местам. Если состав повторялся,
                        указана одна из строк с этим составом.
                      </p>
                      <ul className="mt-2 max-h-64 divide-y divide-ink-700 overflow-y-auto">
                        {rowDifferences.map((row) => {
                          const tab = row.mode === '1v1' ? 'Матчи 1 на 1' : 'Матчи 2 на 2';
                          const form = row.source === 'form';
                          return (
                            <li key={`${row.source}-${row.mode}-${row.rowNumber}`} className="py-2">
                              <p className="font-semibold">
                                {form ? 'Ответы на форму (3)' : tab}, строка {row.rowNumber}
                              </p>
                              <p>{row.players.map((name, i) => `${name} (${row.heroes[i]})`).join(' · ')}</p>
                              <p className="text-parch-400">
                                {form ? `Нет совпадения в «${tab}»` : 'Нет совпадения среди учтённых ответов формы'}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  </li>
                )}
                {[...heroMismatches, ...playerMismatches].slice(0, 20).map((mismatch) => (
                  <li
                    key={`${mismatch.name}-${mismatch.sheet}`}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-crimson-600/30 bg-crimson-600/8 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-parch-100">{mismatch.name}</span>
                    <span className="text-parch-400">
                      в таблице: {mismatch.sheet} · в приложении: {mismatch.app}
                    </span>
                  </li>
                ))}
              </>
            ) : (
              <li className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-xs">
                <Chip tone="neutral">сверка недоступна</Chip>
                <span className="text-parch-400">
                  Сводные листы «Матчи 1 на 1» и «Матчи 2 на 2» недоступны в этом режиме
                  чтения.
                </span>
              </li>
            )}
          </ul>
        </div>

        {hasIssues ? (
          <div>
            <p className="stat-label mb-2">
              Исключено из статистики — {stats.rejectedRows.length}
            </p>
            <ul className="space-y-1.5">
              {stats.rejectedRows.map((row) => (
                <li
                  key={row.rowNumber}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-crimson-600/30 bg-crimson-600/8 px-3 py-2"
                >
                  <span className="chip border border-ink-600 bg-ink-800 text-parch-400">
                    строка {row.rowNumber}
                  </span>
                  <span className="text-xs text-parch-300">{row.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------
   Recent matches feed.

   Every entry shows the mode, the date, both sides of the match (player +
   hero) and the battlefield. Avatars are the real pictures from the IMAGES
   tab — they resolve themselves, so no caller can forget the URL.
--------------------------------------------------------------------------- */

function RecentMatches({ data, limit = 14 }: { data: AppData; limit?: number }) {
  const recent = useMemo(() => {
    return [...data.matches]
      .filter((m) => m.valid)
      .sort((a, b) => matchRecency(b) - matchRecency(a))
      .slice(0, limit);
  }, [data.matches, limit]);

  // Battlefield artwork, keyed by the normalized battlefield name.
  const mapImages = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const entry of data.reference.maps) {
      map.set(mapKey(entry.name), entry.image ?? null);
    }
    return map;
  }, [data.reference.maps]);

  if (recent.length === 0) return <EmptyState message="Нет матчей" />;

  return (
    <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
      {recent.map((match) => (
        <li
          key={match.id}
          className="flex flex-col gap-2 rounded-xl border border-ink-700 bg-ink-900 px-3 py-2.5"
        >
          {/* Mode + date */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tone={match.mode === '1v1' ? 'azure' : 'violet'}>
                {match.mode === '1v1' ? '1 vs 1' : '2 vs 2'}
              </Chip>
              {match.dualControl.length > 0 ? (
                <Chip tone="violet" title="Один игрок вёл обоих героев">
                  1 игрок · 2 героя
                </Chip>
              ) : null}
            </div>
            <span className="shrink-0 text-xs tabular-nums text-parch-500">
              {formatDate(match.timestamp)}
            </span>
          </div>

          {/* Both sides */}
          <div className="flex items-center gap-2 max-[400px]:flex-col max-[400px]:items-stretch max-[400px]:text-center">
            <MatchSide match={match} team={1} />
            <span className="shrink-0 text-[0.65rem] font-semibold uppercase tracking-wide text-parch-600">
              против
            </span>
            <MatchSide match={match} team={2} />
          </div>

          {/* Battlefield */}
          <p className="mt-auto flex items-center gap-2 text-xs text-parch-500">
            {match.map ? (
              <>
                {mapImages.get(mapKey(match.map)) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={mapImages.get(mapKey(match.map)) as string}
                    alt=""
                    loading="lazy"
                    className="h-5 w-5 shrink-0 rounded border border-ink-600 object-cover"
                  />
                ) : (
                  <span
                    className="h-5 w-5 shrink-0 rounded border border-ink-600 bg-ink-800"
                    aria-hidden
                  />
                )}
                <span className="min-w-0 truncate">{match.map}</span>
              </>
            ) : (
              <span className="text-parch-600">{UNSPECIFIED_MAP}</span>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * One side of a match: the players and their heroes.
 *
 * In 1 vs 1 a side is a single player; in 2 vs 2 it is the whole team.
 */
function MatchSide({ match, team }: { match: Match; team: 1 | 2 }) {
  // In 1 vs 1 the teams are not filled in — the two seats are the sides.
  const list =
    team === 1
      ? match.team1Players.length > 0
        ? match.team1Players
        : [match.players[0] ?? '']
      : match.team2Players.length > 0
        ? match.team2Players
        : [match.players[1] ?? ''];
  const heroes =
    team === 1
      ? match.team1Heroes.length > 0
        ? match.team1Heroes
        : [match.heroes[0] ?? '']
      : match.team2Heroes.length > 0
        ? match.team2Heroes
        : [match.heroes[1] ?? ''];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      {list.map((player, index) => (
        <div key={`${player}-${index}`} className="flex min-w-0 items-center gap-1.5">
          <PlayerAvatar name={player} size={22} rounded="rounded-md" />
          <span className="min-w-0 flex-1 truncate text-xs text-parch-200">
            <PlayerLink name={player} />
          </span>
          {heroes[index] ? (
            <span className="flex min-w-0 items-center gap-1" title={heroes[index]}>
              <HeroAvatar name={heroes[index]} size={20} rounded="rounded" />
              <span className="hidden truncate text-[0.7rem] text-parch-500 sm:inline">
                {heroes[index]}
              </span>
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
