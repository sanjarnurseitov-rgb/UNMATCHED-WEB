'use client';

import { useMemo, useState } from 'react';
import {
  Chip,
  EmptyState,
  MapArt,
  Panel,
  WinRateBar,
  formatPct,
} from './ui';
import { Nemeses } from './Nemeses';
import { Duels } from './Duels';
import { HeroAvatar } from './HeroModal';
import { PlayerAvatar, PlayerLink } from './PlayerModal';
import { MIN_GAMES_FOR_TIER } from '@/lib/stats';
import type { AppData } from '@/lib/types';

type Section = 'duels' | 'global' | 'nemeses' | '2v2' | 'maps';

const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'duels', label: 'Подбор соперника' },
  { id: 'nemeses', label: 'Немезиды' },
  { id: 'global', label: 'Общая статистика' },
  { id: '2v2', label: 'Синергии 2 × 2' },
  { id: 'maps', label: 'Поля боя' },
];

export function Matchups({ data }: { data: AppData }) {
  const [section, setSection] = useState<Section>('duels');
  const { stats } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-wide text-parch-100 sm:text-3xl">
          Матчапы <span className="text-gold-500">Unmatched</span>
        </h1>
        <p className="mt-1 text-sm text-parch-500">
          {section === 'duels' ? 'Выберите героя для обзора или двух героев для сравнения.' : section === 'nemeses' ? 'Наши партии и Tabletop League · Только официальные герои' : 'Наши партии · Только официальные герои'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-ink-700 bg-ink-900/60 p-1">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            className="tab-btn flex-1"
            data-active={section === item.id}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div hidden={section !== 'duels'}><Duels data={data} /></div>
      {section === 'global' ? <GlobalStats stats={stats} /> : null}
      {section === 'nemeses' ? <Nemeses data={data} /> : null}
      {section === '2v2' ? <TeamStats stats={stats} /> : null}
      {section === 'maps' ? <MapStats stats={stats} /> : null}
    </div>
  );
}

/* ========================================================================== */
/* Global statistics                                                           */
/* ========================================================================== */

function GlobalStats({ stats }: { stats: AppData['stats'] }) {
  const pickRate = useMemo(
    () => [...stats.heroProfiles].sort((a, b) => b.pickRate - a.pickRate || b.games - a.games),
    [stats.heroProfiles],
  );

  return (
    <div className="space-y-4">
      <Panel title="Победы и популярность героев" subtitle="Герои отсортированы по частоте выбора">
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink-700 text-left">
                <th className="stat-label py-2 pr-3">Герой</th>
                <th className="stat-label py-2 pr-3 text-right">Матчей</th>
                <th className="stat-label py-2 pr-3 text-right">1 vs 1</th>
                <th className="stat-label py-2 pr-3 text-right">2 vs 2</th>
                <th className="stat-label py-2 pr-3 text-right">Пик рейт</th>
                <th className="stat-label w-40 py-2 pr-3">Винрейт</th>
              </tr>
            </thead>
            <tbody>
              {pickRate.map((hero) => (
                <tr key={hero.name} className="border-b border-ink-800/70">
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2.5">
                      <HeroAvatar name={hero.name} image={hero.image} size={28} />
                      <span className="text-parch-100">{hero.name}</span>
                    </div>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-parch-300">{hero.games}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-xs text-parch-400">
                    {hero.games1v1 > 0
                      ? `${hero.games1v1} · ${formatPct(hero.winRate1v1)}`
                      : '—'}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-xs text-parch-400">
                    {hero.games2v2 > 0
                      ? `${hero.games2v2} · ${formatPct(hero.winRate2v2)}`
                      : '—'}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-parch-300">
                    {formatPct(hero.pickRate)}
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <WinRateBar value={hero.winRate} className="flex-1" />
                      <span className="w-12 text-right text-xs font-semibold tabular-nums text-parch-100">
                        {formatPct(hero.winRate)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function TeamStats({ stats }: { stats: AppData['stats'] }) {
  const best = stats.heroSynergies.slice(0, 15);
  const worst = stats.antiSynergies.slice(0, 15);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Лучшие синергии"
          subtitle="Пары героев в одной команде с самым высоким винрейтом"
          action={<Chip tone="emerald">Топ-15</Chip>}
        >
          <SynergyList pairs={best} tone="emerald" />
        </Panel>
        <Panel
          title="Анти-синергии"
          subtitle="Пары героев в одной команде с самым низким винрейтом"
          action={<Chip tone="crimson">Топ-15</Chip>}
        >
          <SynergyList pairs={worst} tone="crimson" />
        </Panel>
      </div>

      <Panel
        title="Синергия игроков"
        subtitle="Какие двое игроков чаще всего выигрывают в одной команде"
      >
        {stats.playerSynergies.length === 0 ? (
          <EmptyState message="Недостаточно данных" />
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left">
                  <th className="stat-label py-2 pr-3">Пара</th>
                  <th className="stat-label py-2 pr-3 text-right">Матчей</th>
                  <th className="stat-label py-2 pr-3 text-right">Побед</th>
                  <th className="stat-label w-36 py-2 pr-3">Винрейт</th>
                </tr>
              </thead>
              <tbody>
                {stats.playerSynergies.slice(0, 12).map((pair) => (
                  <tr key={pair.key} className="border-b border-ink-800/70">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-2">
                        {pair.members.map((member) => (
                          <PlayerAvatar key={member} name={member} size={24} rounded="rounded-md" />
                        ))}
                        <span className="text-parch-100">
                          {pair.members.map((member, index) => (
                            <span key={member}>
                              <PlayerLink name={member} />
                              {index < pair.members.length - 1 ? ' + ' : ''}
                            </span>
                          ))}
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-300">{pair.games}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-emerald-400">
                      {pair.wins}
                    </td>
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
        )}
      </Panel>
    </div>
  );
}

function SynergyList({
  pairs,
  tone,
}: {
  pairs: AppData['stats']['heroSynergies'];
  tone: 'emerald' | 'crimson';
}) {
  if (pairs.length === 0) {
    return <EmptyState message="Недостаточно данных" />;
  }
  return (
    <ul className="space-y-1.5">
      {pairs.map((pair) => (
        <li
          key={pair.key}
          className="flex items-center gap-2.5 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2"
        >
          <span className="flex -space-x-2">
            {pair.members.map((member) => (
              <HeroAvatar
                key={member}
                name={member}
                size={26}
                rounded="rounded-md ring-2 ring-ink-900"
              />
            ))}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-parch-100">
            {pair.members.join(' + ')}
          </span>
          <span className="shrink-0 text-xs text-parch-500">{pair.games} матчей</span>
          <span
            className={`w-12 shrink-0 text-right text-sm font-bold tabular-nums ${
              tone === 'emerald' ? 'text-emerald-400' : 'text-crimson-400'
            }`}
          >
            {formatPct(pair.winRate)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ========================================================================== */
/* Maps                                                                        */
/* ========================================================================== */

function MapStats({ stats }: { stats: AppData['stats'] }) {
  const favouriteMaps = useMemo(
    () =>
      stats.heroProfiles
        .filter((hero) => hero.favoriteMap && hero.games >= MIN_GAMES_FOR_TIER)
        .sort((a, b) => b.games - a.games)
        .slice(0, 12),
    [stats.heroProfiles],
  );

  return (
    <div className="space-y-4">
      <Panel
        title="Популярность полей"
        subtitle="Сколько партий сыграно на каждом поле"
        action={<Chip tone="gold">{stats.maps.length} полей</Chip>}
      >
        {stats.maps.length === 0 ? (
          <EmptyState message="Нет данных о полях" />
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[310px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left">
                  <th className="stat-label py-2 pr-3">#</th>
                  <th className="stat-label py-2 pr-3">Поле</th>
                  <th className="stat-label py-2 pr-3 text-right">Матчей</th>
                </tr>
              </thead>
              <tbody>
                {stats.maps.map((map, index) => (
                  <tr key={map.name} className="border-b border-ink-800/70">
                    <td className="py-2 pr-3 text-xs text-parch-600">{index + 1}</td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2.5">
                        <MapArt
                          name={map.name}
                          image={map.image}
                          className="h-8 w-12 shrink-0"
                          rounded="rounded-md"
                        />
                        <span className="text-parch-100">{map.name}</span>
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums text-parch-300">
                      {map.matches}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Любимые поля героев"
        subtitle="На каком поле каждый герой играет чаще всего"
      >
        {favouriteMaps.length === 0 ? (
          <EmptyState message="Нет данных" />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {favouriteMaps.map((hero) => (
              <div
                key={hero.name}
                className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2"
              >
                <HeroAvatar name={hero.name} image={hero.image} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-parch-100">{hero.name}</p>
                  <p className="truncate text-xs text-parch-500">{hero.favoriteMap?.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  {hero.favoriteMap ? (
                    <MapArt
                      name={hero.favoriteMap.name}
                      image={hero.favoriteMap.image}
                      className="h-8 w-12 shrink-0"
                      rounded="rounded-md"
                    />
                  ) : null}
                  <span className="text-xs tabular-nums text-parch-400">
                    {hero.favoriteMap?.games}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
