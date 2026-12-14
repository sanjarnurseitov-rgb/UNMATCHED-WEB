'use client';

/**
 * The FAQ page.
 *
 * Everything the page shows comes from the spreadsheet: the clarifications,
 * the categories, the card names, the tags and the list of heroes. The page
 * only decides how they are presented.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildFaqIndex,
  emptyFaqFilters,
  faqGeneralEntries,
  faqHeroSections,
  faqInteractionEntries,
  faqPairEntries,
  FAQ_VIEWS,
  filterFaqEntries,
  hasActiveFilters,
  type FaqFilters,
  type FaqUrlState,
  type FaqView,
} from '@/lib/faq';
import { identityKey } from '@/lib/normalize';
import type { FaqEntry, FaqMode, FaqPayload, FaqSort, FaqStatus } from '@/lib/faq-types';
import { Avatar, Chip } from './ui';
import { FaqReferences, findFaqNumber } from './Markdown';
import { FAQEntryCard } from './FAQEntry';
import { FAQHeroSelector } from './FAQHeroSelector';

const SORT_OPTIONS: Array<{ id: FaqSort; label: string }> = [
  { id: 'order', label: 'По порядку в таблице' },
  { id: 'updated', label: 'По обновлению' },
  { id: 'alpha', label: 'По алфавиту' },
];

const STATUS_OPTIONS: Array<{ id: FaqStatus | 'all'; label: string }> = [
  { id: 'all', label: 'Любой статус' },
  { id: 'confirmed', label: 'Подтверждено' },
  { id: 'disputed', label: 'Спорно' },
];

const MODE_OPTIONS: Array<{ id: FaqMode | 'all'; label: string }> = [
  { id: 'all', label: 'Любой режим' },
  { id: '1v1', label: '1 vs 1' },
  { id: '2v2', label: '2 vs 2' },
];

const PAGE_SIZE = 20;

export function FAQ({
  payload,
  state,
  message,
  initial,
}: {
  payload: FaqPayload | null;
  state: 'ok' | 'empty' | 'error';
  message: string | null;
  initial: FaqUrlState;
}) {
  const [view, setView] = useState<FaqView>(initial.view);
  const [filters, setFilters] = useState<FaqFilters>(() => ({
    ...emptyFaqFilters(),
    query: initial.query,
    category: initial.category,
    card: initial.card,
    status: initial.status,
    mode: initial.mode,
    sort: initial.sort,
  }));
  const [heroKey, setHeroKey] = useState<string | null>(
    initial.hero ? identityKey(initial.hero) : null,
  );
  const [opponentKey, setOpponentKey] = useState<string | null>(
    initial.opponent ? identityKey(initial.opponent) : null,
  );
  /**
   * The names as they were written in the link. A hero that is not in the
   * reference (a typo in a shared link, for example) has no canonical name,
   * so the original spelling is kept: it stays visible in the list and the
   * link itself is not silently rewritten.
   */
  const [heroLabel, setHeroLabel] = useState<string | null>(initial.hero ?? null);
  const [opponentLabel, setOpponentLabel] = useState<string | null>(
    initial.opponent ?? null,
  );
  const [openId, setOpenId] = useState<string | null>(initial.id);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const index = useMemo(
    () => buildFaqIndex(payload?.entries ?? []),
    [payload],
  );

  const heroName = useCallback(
    (key: string | null): string | null => {
      if (!key) return null;
      const known = index.heroNames.get(key);
      if (known) return known;
      return payload?.heroes.find((hero) => hero.key === key)?.name ?? null;
    },
    [index.heroNames, payload],
  );

  /* ------------------------------------------------------------------ */
  /* Direct link: open the entry that was asked for.                     */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!initial.id) return;
    const entry = index.byId.get(initial.id);
    if (!entry) return;
    // Give direct links a single result even when the question is beyond page one.
    setFilters({ ...emptyFaqFilters(), query: entry.id });
    setOpenId(entry.id);
    setView('all');
    const timer = window.setTimeout(() => {
      document.getElementById('faq-' + entry.id)?.scrollIntoView({ block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [initial.id, index.byId]);

  /* ------------------------------------------------------------------ */
  /* Keep the address bar in sync with the state.                        */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const params = new URLSearchParams();
    if (view !== 'heroes') params.set('view', view);
    if (openId) params.set('id', openId);
    const hero = heroName(heroKey) ?? heroLabel;
    if (hero) params.set('hero', hero);
    const opponent = heroName(opponentKey) ?? opponentLabel;
    if (opponent) params.set('opponent', opponent);
    if (filters.query.trim()) params.set('q', filters.query.trim());
    if (filters.category) params.set('category', filters.category);
    if (filters.card) params.set('card', filters.card);
    if (filters.status !== 'all') params.set('status', filters.status);
    if (filters.mode !== 'all') params.set('mode', filters.mode);
    if (filters.sort !== 'order') params.set('sort', filters.sort);

    const query = params.toString();
    window.history.replaceState(null, '', query ? '/faq?' + query : '/faq');
  }, [view, openId, heroKey, opponentKey, heroLabel, opponentLabel, filters, heroName]);

  /* Reset the pagination whenever the list changes. */
  const filterSignature = JSON.stringify(filters);
  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [filterSignature, view, heroKey, opponentKey]);

  /* ------------------------------------------------------------------ */
  /* Derived data                                                         */
  /* ------------------------------------------------------------------ */
  const filtered = useMemo(() => filterFaqEntries(index, filters), [index, filters]);

  const exactEntry = findFaqNumber(index.byId, filters.query);
  const list = useMemo(() => {
    if (exactEntry) return [exactEntry];
    if (view === 'general') {
      return faqGeneralEntries(index).filter((entry) =>
        filterFaqEntries({ ...index, entries: faqGeneralEntries(index) }, filters).includes(entry),
      );
    }
    if (view === 'recent') {
      return filterFaqEntries(index, { ...filters, sort: 'updated' });
    }
    if (view === 'interactions') {
      const entries =
        heroKey && opponentKey
          ? faqPairEntries(index, heroKey, opponentKey)
          : heroKey
            ? index.byHero.get(heroKey)?.filter((entry) => entry.heroKeys.length === 2) ?? []
            : faqInteractionEntries(index);
      const query = filters.query.trim().toLowerCase().replace(/ё/g, 'е');
      const words = query.split(/\s+/).filter(Boolean);
      return entries
        .filter((entry) => words.every((word) => entry.searchText.includes(word)))
        .sort((a, b) => {
          const left = a.order ?? Number.MAX_SAFE_INTEGER;
          const right = b.order ?? Number.MAX_SAFE_INTEGER;
          return left - right || a.id.localeCompare(b.id);
        });
    }
    return filtered;
  }, [view, filters, index, heroKey, opponentKey, exactEntry]);

  /* ------------------------------------------------------------------ */
  /* Handlers                                                             */
  /* ------------------------------------------------------------------ */
  const selectHero = useCallback((key: string) => {
    setHeroKey(key);
    setHeroLabel(null);
    setOpponentKey(null);
    setOpponentLabel(null);
    setView('heroes');
    setOpenId(null);
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(emptyFaqFilters());
    setHeroKey(null);
    setHeroLabel(null);
    setOpponentKey(null);
    setOpponentLabel(null);
    setOpenId(null);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Render                                                               */
  /* ------------------------------------------------------------------ */
  if (state === 'error') {
    return (
      <div className="panel p-6 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-parch-100">
          FAQ недоступен
        </h1>
        <p className="mt-2 text-sm text-parch-400">
          {message ?? 'Не удалось загрузить разъяснения из таблицы.'}
        </p>
        <button
          type="button"
          className="btn btn-ghost mt-4"
          onClick={() => window.location.reload()}
        >
          Повторить
        </button>
      </div>
    );
  }

  if (!payload || payload.entries.length === 0) {
    return (
      <div className="panel p-6 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-parch-100">
          FAQ — Энциклопедия правил
        </h1>
        <p className="mt-2 text-sm text-parch-400">
          {message ??
            'В таблице FAQ пока нет опубликованных разъяснений. Добавьте строки на вкладке FAQ и они появятся здесь автоматически.'}
        </p>
      </div>
    );
  }

  const selectedHero = payload.heroes.find((hero) => hero.key === heroKey) ?? null;
  const sections = heroKey ? faqHeroSections(index, heroKey) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-wide text-parch-100 sm:text-3xl">
          FAQ — Энциклопедия правил
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-parch-500">
          Разъяснения по правилам Unmatched: способности героев, взаимодействие карт и
          нестандартные ситуации. Всё содержимое хранится в таблице Google Sheets и
          обновляется автоматически.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-ink-700 bg-ink-900 p-3 text-center">
            <p className="stat-label">Разъяснений</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-gold-400">
              {payload.meta.total}
            </p>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-900 p-3 text-center">
            <p className="stat-label">Героев</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-azure-400">
              {payload.meta.heroCount}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-ink-700 bg-ink-900 p-3 text-center sm:col-span-1">
            <p className="stat-label">Обновлено</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-parch-100">
              {payload.meta.lastUpdated
                ? payload.meta.lastUpdated.split('-').reverse().join('.')
                : '—'}
            </p>
          </div>
        </div>
      </header>

      {/* View tabs */}
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Разделы FAQ">
        {FAQ_VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (exactEntry) setFilters((current) => ({ ...current, query: '' }));
              setView(item.id);
              setOpenId(null);
              if (item.id !== 'interactions') setOpponentKey(null);
            }}
            aria-current={view === item.id}
            className={`tab-btn px-3 py-1.5 text-xs sm:text-sm ${
              view === item.id ? 'text-gold-300' : ''
            }`}
            data-active={view === item.id}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Filters */}
      <section className="rounded-xl border border-ink-700 bg-ink-900 p-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <label className="lg:col-span-2">
            <span className="stat-label">Поиск</span>
            <input
              type="search"
              value={filters.query}
              onChange={(event) => {
                const query = event.target.value;
                const found = findFaqNumber(index.byId, query);
                if (found || exactEntry) setOpenId(found?.id ?? null);
                setFilters((current) => ({ ...current, query }));
              }}
              placeholder="Вопрос, герой, карта или № FAQ…"
              className="field mt-1"
              aria-label="Поиск по FAQ"
            />
          </label>

          <label>
            <span className="stat-label">Категория</span>
            <select
              value={filters.category ?? ''}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  category: event.target.value || null,
                }))
              }
              className="field mt-1"
            >
              <option value="">Все категории</option>
              {payload.facets.categories.map((category) => (
                <option key={category} value={identityKey(category)}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="stat-label">Карта</span>
            <select
              value={filters.card ?? ''}
              onChange={(event) =>
                setFilters((current) => ({ ...current, card: event.target.value || null }))
              }
              className="field mt-1"
            >
              <option value="">Все карты</option>
              {payload.facets.cards.map((card) => (
                <option key={card} value={identityKey(card)}>
                  {card}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="stat-label">Статус</span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value as FaqStatus | 'all',
                }))
              }
              className="field mt-1"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="stat-label">Режим</span>
            <select
              value={filters.mode}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  mode: event.target.value as FaqMode | 'all',
                }))
              }
              className="field mt-1"
            >
              {MODE_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            <span className="stat-label">Сортировка</span>
            <select
              value={filters.sort}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  sort: event.target.value as FaqSort,
                }))
              }
              className="field w-auto py-1 text-xs"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {hasActiveFilters(filters) || heroKey || opponentKey ? (
            <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          ) : null}

          <span className="ml-auto text-xs text-parch-500">
            {view === 'interactions'
              ? 'Найдено взаимодействий: ' + list.length
              : 'Найдено разъяснений: ' + list.length}
          </span>
        </div>
      </section>

      <FaqReferences entries={index.byId}>
        {exactEntry ? (
          <FaqSection title={exactEntry.id} entries={[exactEntry]} openId={openId} setOpenId={setOpenId} />
        ) : (
          <>
            {view === 'heroes' ? (
              selectedHero && sections ? (
                <section className="space-y-4">
                  <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <Avatar
                        name={selectedHero.name}
                        image={selectedHero.image}
                        size={56}
                        rounded="rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-parch-100">
                          {selectedHero.name}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Chip tone="gold">{selectedHero.entries} разъяснений</Chip>
                          {selectedHero.homebrew ? <Chip tone="violet">фан-персонаж</Chip> : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost px-3 py-1.5 text-xs"
                        onClick={() => {
                          setHeroKey(null);
                          setHeroLabel(null);
                          setOpenId(null);
                        }}
                      >
                        ← Ко всем героям
                      </button>
                    </div>
                  </div>

                  {selectedHero.entries === 0 ? (
                    <p className="rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm text-parch-400">
                      Для этого героя пока нет разъяснений.
                    </p>
                  ) : (
                    <>
                      {sections.own.length ? (
                        <FaqSection group="rules" title="Правила героя" entries={sections.own} openId={openId} setOpenId={setOpenId} />
                      ) : null}

                      {sections.cards.length ? (
                        <FaqSection group="cards" title="Уточнения по картам" entries={sections.cards} openId={openId} setOpenId={setOpenId} />
                      ) : null}

                      {sections.interactions.length ? (
                        <FaqSection
                          group="pairs" title="Взаимодействия с другими героями"
                          entries={sections.interactions}
                          openId={openId}
                          setOpenId={setOpenId}
                        />
                      ) : null}

                      <FaqSection
                        group="recent" title="Недавно обновлённые"
                        entries={[...sections.own, ...sections.cards, ...sections.interactions]
                          .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
                          .slice(0, 5)}
                        openId={openId}
                        setOpenId={setOpenId}
                        compact
                      />
                    </>
                  )}
                </section>
              ) : (
                <section className="rounded-xl border border-ink-700 bg-ink-900 p-4">
                  <p className="stat-label">Выберите героя</p>
                  <div className="mt-3">
                    <FAQHeroSelector
                      heroes={payload.heroes}
                      selectedKey={heroKey}
                      onSelect={selectHero}
                    />
                  </div>
                </section>
              )
            ) : null}

            {view === 'interactions' ? (
              <section className="space-y-4">
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-ink-700 bg-ink-900 p-4 sm:grid-cols-2">
                  <label>
                    <span className="stat-label">Первый герой</span>
                    <select
                      value={heroKey ?? ''}
                      onChange={(event) => {
                        const value = event.target.value;
                        const key = value ? identityKey(value) : null;
                        setHeroKey(key);
                        setHeroLabel(
                          key ? (payload.heroes.find((hero) => hero.key === key)?.name ?? value) : null,
                        );
                        setOpenId(null);
                      }}
                      className="field mt-1"
                    >
                      <option value="">— выберите героя —</option>
                      {heroKey && heroLabel && !payload.heroes.some((hero) => hero.key === heroKey) ? (
                        <option value={heroKey}>{heroLabel}</option>
                      ) : null}
                      {payload.heroes.map((hero) => (
                        <option key={hero.key} value={hero.key}>
                          {hero.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    <span className="stat-label">Второй герой</span>
                    <select
                      value={opponentKey ?? ''}
                      onChange={(event) => {
                        const value = event.target.value;
                        const key = value ? identityKey(value) : null;
                        setOpponentKey(key);
                        setOpponentLabel(
                          key ? (payload.heroes.find((hero) => hero.key === key)?.name ?? value) : null,
                        );
                        setOpenId(null);
                      }}
                      className="field mt-1"
                    >
                      <option value="">— выберите героя —</option>
                      {opponentKey && opponentLabel && !payload.heroes.some((hero) => hero.key === opponentKey) ? (
                        <option value={opponentKey}>{opponentLabel}</option>
                      ) : null}
                      {payload.heroes.map((hero) => (
                        <option key={hero.key} value={hero.key}>
                          {hero.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {heroKey ? (
                  <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
                    <p className="stat-label">
                      Герои, с которыми у «{heroName(heroKey) ?? ''}» есть взаимодействия
                    </p>
                    {sections && sections.opponents.length ? (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {sections.opponents.map((pair) => {
                          const otherKey = identityKey(pair.b);
                          const active = otherKey === opponentKey;
                          return (
                            <li key={pair.b}>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpponentKey(otherKey);
                                  setOpenId(null);
                                }}
                                className={`chip border transition ${
                                  active
                                    ? 'border-gold-500/50 bg-gold-500/15 text-gold-300'
                                    : 'border-ink-600 bg-ink-700/70 text-parch-300 hover:text-parch-100'
                                }`}
                              >
                                {pair.b} · {pair.count}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-parch-500">
                        Для этого героя пока нет описанных взаимодействий.
                      </p>
                    )}
                  </div>
                ) : null}

                {heroKey && opponentKey ? (
                  list.length ? (
                    <FaqSection title="Взаимодействия" entries={list} openId={openId} setOpenId={setOpenId} />
                  ) : (
                    <p className="rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm text-parch-400">
                      Для этих героев пока нет описанных взаимодействий.
                    </p>
                  )
                ) : null}

                {heroKey || opponentKey ? (
                  <FaqSection
                    title="Общие правила выбранных героев"
                    entries={index.entries.filter(
                      (entry) =>
                        entry.heroKeys.length === 1 &&
                        (entry.heroKeys[0] === heroKey || entry.heroKeys[0] === opponentKey),
                    )}
                    openId={openId}
                    setOpenId={setOpenId}
                  />
                ) : null}
              </section>
            ) : null}

            {view === 'all' || view === 'general' || view === 'recent' ? (
              list.length ? (
                <FaqSection
                  title={
                    view === 'general'
                      ? 'Общие правила'
                      : view === 'recent'
                        ? 'Недавно обновлённые'
                        : 'Все разъяснения'
                  }
                  entries={list}
                  openId={openId}
                  setOpenId={setOpenId}
                  paginate
                />
              ) : (
                <p className="rounded-xl border border-ink-700 bg-ink-900 p-4 text-sm text-parch-400">
                  {view === 'general'
                    ? 'Общих правил пока нет — добавьте строку без героев на вкладке FAQ.'
                    : 'Ничего не найдено. Попробуйте изменить фильтры или сбросить их.'}
                </p>
              )
            ) : null}
          </>
        )}
      </FaqReferences>
    </div>
  );
}

const heroGroups = {
  rules: {
    color: '#f7d27a',
    icon: 'M12 3 3 6v6c0 4 4 7 9 10 5-3 9-6 9-10V6L12 3Z M8.5 12l2.3 2.3 4.7-5',
  },
  cards: {
    color: '#87c5ff',
    icon: 'M9 7h11v14H9z M6 17H4V3h11v1 M14.5 11l2.5 3-2.5 3-2.5-3z',
  },
  pairs: {
    color: '#c2a7ff',
    icon: 'M3 7h17l-4-4 M21 17H4l4 4 M16 11l4-4 M8 13l-4 4',
  },
  recent: {
    color: '#76dfb7',
    icon: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 7v5l4 2',
  },
} as const;

/** A titled list of clarifications. */
function FaqSection({
  group,
  title,
  entries,
  openId,
  setOpenId,
  compact = false,
  paginate = false,
}: {
  title: string;
  entries: FaqEntry[];
  openId: string | null;
  setOpenId: (id: string | null) => void;
  group?: keyof typeof heroGroups;
  compact?: boolean;
  paginate?: boolean;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const visible = paginate ? entries.slice(0, limit) : entries;

  if (!entries.length) return null;

  return (
    <section className={group && group !== 'rules' ? 'pt-3' : undefined}>
      {group ? (
        <h2
          className="flex items-center gap-2.5 rounded-lg border border-l-4 px-3 py-2.5 sm:gap-3 sm:px-4"
          style={{
            color: heroGroups[group].color,
            borderColor: heroGroups[group].color + '42',
            borderLeftColor: heroGroups[group].color,
            background: 'linear-gradient(100deg, ' + heroGroups[group].color + '1f, transparent 80%), #0d1321',
          }}
        >
          <svg aria-hidden="true" className="shrink-0" width="20" height="20" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            <path d={heroGroups[group].icon} />
          </svg>
          <span className="min-w-0 font-[family-name:var(--font-display)] text-base font-bold leading-tight sm:text-lg">
            {title}
          </span>
          <span className="ml-auto shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
            style={{ backgroundColor: heroGroups[group].color + '1f' }}>
            <span className="sr-only">Вопросов в разделе: </span>
            {entries.length}
          </span>
        </h2>
      ) : (
        <h2 className="panel-title text-sm">{title}</h2>
      )}
      <ul className={`mt-2 space-y-2 ${compact ? 'text-sm' : ''}`}>
        {visible.map((entry) => (
          <li key={entry.id}>
            <FAQEntryCard
              entry={entry}
              open={openId === entry.id}
              onOpenChange={(next) => setOpenId(next ? entry.id : null)}
            />
          </li>
        ))}
      </ul>
      {paginate && entries.length > limit ? (
        <button
          type="button"
          className="btn btn-ghost mt-3 w-full text-xs"
          onClick={() => setLimit((current) => current + PAGE_SIZE)}
        >
          Показать ещё ({entries.length - limit})
        </button>
      ) : null}
    </section>
  );
}
