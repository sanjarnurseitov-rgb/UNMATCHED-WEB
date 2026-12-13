'use client';

/**
 * Hero picker for the FAQ.
 *
 * The list comes from the same hero reference the rest of the app uses, so
 * heroes that never appeared in a recorded match are listed as well. A
 * portrait comes from the IMAGES tab; when it is missing the usual monogram
 * is shown.
 */
import { useMemo, useState } from 'react';
import type { FaqHero } from '@/lib/faq-types';
import { Avatar, Chip } from './ui';

export type HeroFilter = 'all' | 'official' | 'homebrew' | 'withEntries';

const FILTERS: Array<{ id: HeroFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'official', label: 'Официальные' },
  { id: 'homebrew', label: 'Фан-герои' },
  { id: 'withEntries', label: 'С разъяснениями' },
];

export function FAQHeroSelector({
  heroes,
  selectedKey,
  onSelect,
}: {
  heroes: FaqHero[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HeroFilter>('all');

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/ё/g, 'е');
    return heroes.filter((hero) => {
      if (filter === 'official' && hero.homebrew) return false;
      if (filter === 'homebrew' && !hero.homebrew) return false;
      if (filter === 'withEntries' && hero.entries === 0) return false;
      if (!needle) return true;
      return hero.name.toLowerCase().replace(/ё/g, 'е').includes(needle);
    });
  }, [heroes, query, filter]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск героя…"
          aria-label="Поиск героя"
          className="field max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={`chip border transition ${
                filter === item.id
                  ? 'border-gold-500/40 bg-gold-500/15 text-gold-300'
                  : 'border-ink-600 bg-ink-700/70 text-parch-400 hover:text-parch-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-parch-500">
          {visible.length} из {heroes.length}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-parch-500">Ни один герой не подходит под фильтр.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((hero) => {
            const active = hero.key === selectedKey;
            return (
              <li key={hero.key}>
                <button
                  type="button"
                  onClick={() => onSelect(hero.key)}
                  aria-pressed={active}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 ${
                    active
                      ? 'border-gold-500/50 bg-gold-500/10'
                      : 'border-white/5 bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <Avatar name={hero.name} image={hero.image} size={34} rounded="rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-parch-100">
                      {hero.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1">
                      {hero.entries > 0 ? (
                        <Chip tone="gold">{hero.entries}</Chip>
                      ) : (
                        <Chip tone="neutral">—</Chip>
                      )}
                      {hero.homebrew ? <Chip tone="violet">фан</Chip> : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
