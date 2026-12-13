/**
 * FAQ logic — pure functions, no React and no I/O.
 *
 * The spreadsheet is the single source of truth: categories, card names,
 * tags, heroes and statuses are all read from it. Nothing about the content
 * is hard-coded here, so a new row in the sheet shows up on the website
 * without touching the code.
 */
import { identityKey } from './normalize';
import type {
  FaqDiagnostics,
  FaqEntry,
  FaqImage,
  FaqMode,
  FaqPair,
  FaqSort,
  FaqStatus,
} from './faq-types';

/* ---------------------------------------------------------------------------
   Sheet layout
--------------------------------------------------------------------------- */

/** Tab that holds the clarifications. */
export const FAQ_TAB_TITLE = 'FAQ';
/** Tab that holds the images. */
export const FAQ_IMAGES_TAB_TITLE = 'FAQ_IMAGES';

/** Header names of the FAQ tab, in column order. */
export const FAQ_HEADERS = [
  'ID',
  'Герой 1',
  'Герой 2',
  'Категория',
  'Карты',
  'Вопрос',
  'Ответ',
  'Источник',
  'Статус',
  'Дата обновления',
  'Режим',
  'Теги',
  'Порядок',
] as const;

/** Header names of the FAQ_IMAGES tab, in column order. */
export const FAQ_IMAGES_HEADERS = [
  'ID вопроса',
  'URL изображения',
  'Подпись',
  'Порядок',
] as const;

/* ---------------------------------------------------------------------------
   Small helpers
--------------------------------------------------------------------------- */

/** Fold a string for searching: lower case, "ё" → "е", collapsed spaces. */
export function searchKey(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

/** Split a cell that holds several values separated by semicolons. */
export function splitList(raw: string): string[] {
  return raw
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Only http(s) links are accepted; anything else is dropped. */
export function isSafeUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' || url.protocol === 'http:';
}

/** Find the first http(s) link inside a text. */
export function extractUrl(raw: string): string | null {
  const match = raw.match(/https?:\/\/[^\s)>,;"']+/i);
  if (!match) return null;
  const url = match[0].replace(/[.,;)]+$/, '');
  return isSafeUrl(url) ? url : null;
}

/** Russian status labels as they appear in the sheet. */
const STATUS_LABELS: Record<FaqStatus, string> = {
  confirmed: 'Подтверждено',
  disputed: 'Спорно',
  draft: 'Черновик',
  archived: 'Архив',
};

const STATUS_BY_LABEL: Record<string, FaqStatus> = {
  'подтверждено': 'confirmed',
  'подтверждённо': 'confirmed',
  'спорно': 'disputed',
  'черновик': 'draft',
  'архив': 'archived',
};

/** Convert the status cell into a known status, or null when unknown. */
export function parseFaqStatus(raw: string): FaqStatus | null {
  const value = raw.trim().toLowerCase().replace(/ё/g, 'е');
  return STATUS_BY_LABEL[value] ?? null;
}

/** Only confirmed and disputed rulings are published. */
export function isPublishedStatus(status: FaqStatus): boolean {
  return status === 'confirmed' || status === 'disputed';
}

/** Russian label of a status. */
export function faqStatusLabel(status: FaqStatus): string {
  return STATUS_LABELS[status];
}

/** Convert the mode cell into a known mode; an empty cell means "all". */
export function parseFaqMode(raw: string): FaqMode {
  const value = raw.trim().toLowerCase().replace(/ё/g, 'е');
  if (!value) return 'all';
  if (value === 'все' || value === 'all' || value === 'любой' || value === 'общий') return 'all';

  /**
   * The separator is written in every possible way: «1 vs 1», «1х1»,
   * «1 на 1», «1v1». Only the digits are looked at, so the mode is found
   * no matter how the author spelled it.
   */
  const ones = (value.match(/1/g) ?? []).length;
  const twos = (value.match(/2/g) ?? []).length;
  if (ones === 2 && twos === 0) return '1v1';
  if (twos === 2 && ones === 0) return '2v2';
  return 'all';
}

/**
 * Parse the date cell.
 *
 * The sheet is filled in by hand, so both `2026-12-13` and `13.12.2026`
 * appear. The result is an ISO date and the Russian display form.
 */
export function parseFaqDate(raw: string): { iso: string | null; display: string | null } {
  const value = raw.trim();
  if (!value) return { iso: null, display: null };

  const build = (year: number, month: number, day: number) => {
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return { iso: null, display: null };
    }
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return { iso: null, display: null };
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      iso: date.toISOString().slice(0, 10),
      display: pad(day) + '.' + pad(month) + '.' + year,
    };
  };

  let m = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return build(Number(m[1]), Number(m[2]), Number(m[3]));

  m = value.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  if (m) return build(Number(m[3]), Number(m[2]), Number(m[1]));

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return build(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate());
  }
  return { iso: null, display: null };
}

/** Parse a numeric cell; an empty or broken value means "no manual order". */
function parseOrder(raw: string): number | null {
  const value = raw.trim().replace(',', '.');
  if (!value) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/* ---------------------------------------------------------------------------
   Column detection
--------------------------------------------------------------------------- */

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

/**
 * Find the column of every header.
 *
 * The header row is the source of truth, so the columns may be reordered or
 * extended without breaking the parser. When the header is missing or
 * unrecognised the documented positional order is used instead.
 */
function columnMap(
  header: string[],
  expected: readonly string[],
  required: readonly string[],
): { index: number; byName: boolean }[] {
  const normalized = header.map(normalizeHeader);
  /** position of the expected column -> index of the real column */
  const found = new Map<number, number>();
  /** real columns that are already taken by a header */
  const taken = new Set<number>();

  expected.forEach((name, position) => {
    const target = normalizeHeader(name);
    const at = normalized.findIndex((cell, index) => cell === target && !taken.has(index));
    if (at >= 0) {
      found.set(position, at);
      taken.add(at);
    }
  });

  const byName = required.every((name) => {
    const position = expected.indexOf(name);
    return position >= 0 && found.has(position);
  });

  return expected.map((_, position) => ({
    index: byName ? (found.get(position) ?? position) : position,
    byName,
  }));
}

/* ---------------------------------------------------------------------------
   Parsing
--------------------------------------------------------------------------- */

export interface FaqParseResult {
  entries: FaqEntry[];
  diagnostics: FaqDiagnostics;
}

function emptyDiagnostics(): FaqDiagnostics {
  return {
    skippedRows: 0,
    duplicateIds: [],
    unknownStatuses: 0,
    invalidDates: 0,
    invalidImageUrls: 0,
    orphanImages: 0,
    published: 0,
    hidden: 0,
  };
}

/**
 * Parse the FAQ tab.
 *
 * Only rows with an ID, a question, an answer and a known status are kept.
 * When an ID occurs twice the first row wins, so the result never depends on
 * how the sheet is sorted; the duplicates are reported in the diagnostics.
 */
export function parseFaqSheet(rows: string[][]): FaqParseResult {
  const diagnostics = emptyDiagnostics();
  if (!rows.length) return { entries: [], diagnostics };

  const header = rows[0] ?? [];
  const columns = columnMap(header, FAQ_HEADERS, ['Вопрос', 'Ответ', 'Статус']);
  const body = columns.some((c) => c.byName) ? rows.slice(1) : rows;

  const entries: FaqEntry[] = [];
  const seen = new Set<string>();

  for (const row of body) {
    const cell = (position: number) => (row[columns[position].index] ?? '').trim();

    const id = cell(0);
    const question = cell(5);
    const answer = cell(6);
    const statusRaw = cell(8);

    if (!id || !question || !answer || !statusRaw) {
      diagnostics.skippedRows += 1;
      continue;
    }

    const status = parseFaqStatus(statusRaw);
    if (!status) {
      // An unknown status is never published automatically.
      diagnostics.unknownStatuses += 1;
      diagnostics.hidden += 1;
      continue;
    }

    if (seen.has(id)) {
      if (!diagnostics.duplicateIds.includes(id)) diagnostics.duplicateIds.push(id);
      continue;
    }
    seen.add(id);

    const hero1 = cell(1) || null;
    const hero2 = cell(2) || null;
    const heroKeys = [hero1, hero2]
      .filter((name): name is string => Boolean(name))
      .map((name) => identityKey(name));

    const date = parseFaqDate(cell(9));
    if (cell(9) && !date.iso) diagnostics.invalidDates += 1;

    const sourceCell = cell(7);
    const sourceUrl = extractUrl(sourceCell);

    const entry: FaqEntry = {
      id,
      hero1,
      hero2,
      heroKeys: [...new Set(heroKeys)],
      category: cell(3) || null,
      cards: splitList(cell(4)),
      question,
      answer,
      source: sourceCell || null,
      sourceUrl,
      status,
      updatedAt: date.iso,
      updatedDisplay: date.display,
      mode: parseFaqMode(cell(10)),
      tags: splitList(cell(11)),
      order: parseOrder(cell(12)),
      images: [],
      searchText: '',
    };

    entry.searchText = searchKey(
      [
        entry.id,
        entry.hero1 ?? '',
        entry.hero2 ?? '',
        entry.category ?? '',
        entry.cards.join(' '),
        entry.question,
        entry.answer,
        entry.source ?? '',
        entry.tags.join(' '),
      ].join(' '),
    );

    entries.push(entry);
  }

  return { entries, diagnostics };
}

/**
 * Parse the FAQ_IMAGES tab.
 *
 * Rows with an unsafe URL are dropped, the rest are attached to their entry
 * later — images that point at an unknown or unpublished ID are ignored.
 */
export function parseFaqImagesSheet(rows: string[][]): {
  images: FaqImage[];
  diagnostics: FaqDiagnostics;
} {
  const diagnostics = emptyDiagnostics();
  if (!rows.length) return { images: [], diagnostics };

  const header = rows[0] ?? [];
  const columns = columnMap(header, FAQ_IMAGES_HEADERS, ['ID вопроса', 'URL изображения']);
  const body = columns.some((c) => c.byName) ? rows.slice(1) : rows;

  const images: FaqImage[] = [];

  for (const row of body) {
    const cell = (position: number) => (row[columns[position].index] ?? '').trim();
    const entryId = cell(0);
    const url = cell(1);
    if (!entryId || !url) continue;

    if (!isSafeUrl(url)) {
      diagnostics.invalidImageUrls += 1;
      continue;
    }

    images.push({
      entryId,
      url,
      caption: cell(2) || null,
      order: parseOrder(cell(3)),
    });
  }

  return { images, diagnostics };
}

/**
 * Attach the images to their entries.
 *
 * Images of unpublished or unknown entries are dropped — an unpublished
 * ruling must not leak through its pictures.
 */
export function attachFaqImages(
  entries: FaqEntry[],
  images: FaqImage[],
): { orphanImages: number } {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  let orphanImages = 0;

  for (const image of images) {
    const entry = byId.get(image.entryId);
    if (!entry) {
      orphanImages += 1;
      continue;
    }
    entry.images.push(image);
  }

  for (const entry of entries) {
    entry.images.sort((a, b) => {
      const left = a.order ?? Number.MAX_SAFE_INTEGER;
      const right = b.order ?? Number.MAX_SAFE_INTEGER;
      return left - right || a.url.localeCompare(b.url);
    });
  }

  return { orphanImages };
}


/* ---------------------------------------------------------------------------
   State read from the URL
--------------------------------------------------------------------------- */

/** The sections of the FAQ page. */
export type FaqView = 'heroes' | 'interactions' | 'all' | 'general' | 'recent';

/** The sections, in the order they are shown. */
export const FAQ_VIEWS: Array<{ id: FaqView; label: string }> = [
  { id: 'heroes', label: 'По героям' },
  { id: 'interactions', label: 'Взаимодействия героев' },
  { id: 'all', label: 'Все вопросы' },
  { id: 'general', label: 'Общие правила' },
  { id: 'recent', label: 'Недавно обновлённые' },
];

/** The state the page reads from the URL. */
export interface FaqUrlState {
  /** Which section of the page is open. */
  view: FaqView;
  /** The clarification that is opened. */
  id: string | null;
  /** Primary hero, as written in the URL. */
  hero: string | null;
  /** Second hero, as written in the URL. */
  opponent: string | null;
  /** Free-text query. */
  query: string;
  /** Category key. */
  category: string | null;
  /** Card key. */
  card: string | null;
  /** Publication status. */
  status: FaqStatus | 'all';
  /** Game mode. */
  mode: FaqMode | 'all';
  /** Order of the list. */
  sort: FaqSort;
}

/**
 * Read the initial state from the query string of a server request.
 *
 * The helper lives in the library so that the server component can call it:
 * a function exported from a client-only module cannot be invoked there.
 */
export function faqStateFromParams(
  params: Record<string, string | string[] | undefined>,
): FaqUrlState {
  const first = (value: string | string[] | undefined): string => {
    if (Array.isArray(value)) return value[0] ?? '';
    return value ?? '';
  };

  const hero = first(params.hero).trim();
  const opponent = first(params.opponent).trim();
  const rawView = first(params.view).trim();
  const known = FAQ_VIEWS.some((item) => item.id === rawView);

  const status = first(params.status).trim().toLowerCase();
  const mode = first(params.mode).trim().toLowerCase();
  const sort = first(params.sort).trim().toLowerCase();

  return {
    view: known ? (rawView as FaqView) : opponent ? 'interactions' : 'heroes',
    id: first(params.id).trim() || null,
    hero: hero || null,
    opponent: opponent || null,
    query: first(params.q),
    category: first(params.category).trim() || null,
    card: first(params.card).trim() || null,
    status:
      status === 'confirmed' || status === 'disputed' ? (status as FaqStatus) : 'all',
    mode: mode === '1v1' || mode === '2v2' ? (mode as FaqMode) : 'all',
    sort: sort === 'updated' || sort === 'alpha' ? (sort as FaqSort) : 'order',
  };
}
/* ---------------------------------------------------------------------------
   Indexing
--------------------------------------------------------------------------- */

/** Key of a hero pair — the order of the heroes does not matter. */
export function faqPairKey(keyA: string, keyB: string): string {
  return [keyA, keyB].sort().join('::');
}

export interface FaqIndex {
  entries: FaqEntry[];
  byId: Map<string, FaqEntry>;
  byHero: Map<string, FaqEntry[]>;
  byPair: Map<string, FaqEntry[]>;
  byCategory: Map<string, FaqEntry[]>;
  byCard: Map<string, FaqEntry[]>;
  byTag: Map<string, FaqEntry[]>;
  categories: string[];
  cards: string[];
  tags: string[];
  /** Display name of every hero that appears in the FAQ. */
  heroNames: Map<string, string>;
  /** Hero pairs with recorded interactions. */
  pairs: FaqPair[];
  /** Date of the most recent clarification. */
  lastUpdated: string | null;
}

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** Build the lookup tables the page works with. */
export function buildFaqIndex(entries: FaqEntry[]): FaqIndex {
  const byId = new Map<string, FaqEntry>();
  const byHero = new Map<string, FaqEntry[]>();
  const byPair = new Map<string, FaqEntry[]>();
  const byCategory = new Map<string, FaqEntry[]>();
  const byCard = new Map<string, FaqEntry[]>();
  const byTag = new Map<string, FaqEntry[]>();
  const heroNames = new Map<string, string>();
  const categoryNames = new Map<string, string>();
  const cardNames = new Map<string, string>();
  const tagNames = new Map<string, string>();
  let lastUpdated: string | null = null;

  for (const entry of entries) {
    byId.set(entry.id, entry);

    for (const key of entry.heroKeys) {
      push(byHero, key, entry);
      const name = key === identityKey(entry.hero1 ?? '') ? entry.hero1 : entry.hero2;
      if (name && !heroNames.has(key)) heroNames.set(key, name);
    }

    if (entry.heroKeys.length === 2) {
      push(byPair, faqPairKey(entry.heroKeys[0], entry.heroKeys[1]), entry);
    }

    if (entry.category) {
      const key = identityKey(entry.category);
      push(byCategory, key, entry);
      if (!categoryNames.has(key)) categoryNames.set(key, entry.category);
    }

    for (const card of entry.cards) {
      const key = identityKey(card);
      push(byCard, key, entry);
      if (!cardNames.has(key)) cardNames.set(key, card);
    }

    for (const tag of entry.tags) {
      const key = identityKey(tag);
      push(byTag, key, entry);
      if (!tagNames.has(key)) tagNames.set(key, tag);
    }

    if (entry.updatedAt && (!lastUpdated || entry.updatedAt > lastUpdated)) {
      lastUpdated = entry.updatedAt;
    }
  }

  const pairs: FaqPair[] = [];
  for (const [key, list] of byPair) {
    const [keyA, keyB] = key.split('::');
    pairs.push({
      a: heroNames.get(keyA) ?? keyA,
      b: heroNames.get(keyB) ?? keyB,
      count: list.length,
    });
  }
  pairs.sort((a, b) => b.count - a.count || a.a.localeCompare(a.a, 'ru'));

  const byName = (map: Map<string, string>) =>
    [...map.values()].sort((a, b) => a.localeCompare(b, 'ru'));

  return {
    entries,
    byId,
    byHero,
    byPair,
    byCategory,
    byCard,
    byTag,
    categories: byName(categoryNames),
    cards: byName(cardNames),
    tags: byName(tagNames),
    heroNames,
    pairs,
    lastUpdated,
  };
}

/* ---------------------------------------------------------------------------
   Filtering, searching and sorting
--------------------------------------------------------------------------- */

export interface FaqFilters {
  /** Free-text query. */
  query: string;
  /** Primary hero key. */
  hero: string | null;
  /** Second hero key — used by the interaction view. */
  opponent: string | null;
  /** Category key. */
  category: string | null;
  /** Card key. */
  card: string | null;
  /** Publication status. */
  status: FaqStatus | 'all';
  /** Game mode. */
  mode: FaqMode | 'all';
  /** Order of the list. */
  sort: FaqSort;
}

/** All filters cleared. */
export function emptyFaqFilters(): FaqFilters {
  return {
    query: '',
    hero: null,
    opponent: null,
    category: null,
    card: null,
    status: 'all',
    mode: 'all',
    sort: 'order',
  };
}

/** True when no filter is active. */
export function hasActiveFilters(filters: FaqFilters): boolean {
  return Boolean(
    filters.query.trim() ||
      filters.hero ||
      filters.opponent ||
      filters.category ||
      filters.card ||
      filters.status !== 'all' ||
      filters.mode !== 'all',
  );
}

/**
 * Apply the filters.
 *
 * The hero filter matches both columns, so an entry about "Царь Леонид и
 * Домино" is found under either hero. The opponent filter narrows the list
 * down to the entries that mention both heroes.
 */
export function filterFaqEntries(index: FaqIndex, filters: FaqFilters): FaqEntry[] {
  const words = filters.query
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/\s+/)
    .filter(Boolean);

  let list = index.entries;

  if (filters.hero) {
    list = list.filter((entry) => entry.heroKeys.includes(filters.hero as string));
  }

  if (filters.opponent) {
    list = list.filter((entry) => entry.heroKeys.includes(filters.opponent as string));
  }

  if (filters.category) {
    list = list.filter(
      (entry) => entry.category && identityKey(entry.category) === filters.category,
    );
  }

  if (filters.card) {
    list = list.filter((entry) =>
      entry.cards.some((card) => identityKey(card) === filters.card),
    );
  }

  if (filters.status !== 'all') {
    list = list.filter((entry) => entry.status === filters.status);
  }

  if (filters.mode !== 'all') {
    list = list.filter((entry) => entry.mode === filters.mode);
  }

  if (words.length) {
    list = list.filter((entry) => words.every((word) => entry.searchText.includes(word)));
  }

  return sortFaqEntries(list, filters.sort);
}

/** Sort the entries the way the page shows them. */
export function sortFaqEntries(entries: FaqEntry[], sort: FaqSort): FaqEntry[] {
  const list = [...entries];
  if (sort === 'updated') {
    list.sort((a, b) => {
      if (a.updatedAt && b.updatedAt && a.updatedAt !== b.updatedAt) {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (a.updatedAt && !b.updatedAt) return -1;
      if (!a.updatedAt && b.updatedAt) return 1;
      return a.id.localeCompare(b.id);
    });
  } else if (sort === 'alpha') {
    list.sort(
      (a, b) => a.question.localeCompare(b.question, 'ru') || a.id.localeCompare(b.id),
    );
  } else {
    list.sort((a, b) => {
      const left = a.order ?? Number.MAX_SAFE_INTEGER;
      const right = b.order ?? Number.MAX_SAFE_INTEGER;
      return left - right || a.id.localeCompare(b.id);
    });
  }
  return list;
}

/** Entries that describe an interaction between two heroes. */
export function faqInteractionEntries(index: FaqIndex): FaqEntry[] {
  return index.entries.filter((entry) => entry.heroKeys.length === 2);
}

/** Entries without any hero — the general gameplay rules. */
export function faqGeneralEntries(index: FaqIndex): FaqEntry[] {
  return index.entries.filter((entry) => entry.heroKeys.length === 0);
}

/**
 * The entries of one hero, split into the sections the hero page shows.
 */
export interface FaqHeroSections {
  /** Clarifications about the hero itself. */
  own: FaqEntry[];
  /** Clarifications that mention a card. */
  cards: FaqEntry[];
  /** Clarifications about an interaction with another hero. */
  interactions: FaqEntry[];
  /** The other heroes this hero has recorded interactions with. */
  opponents: FaqPair[];
}

export function faqHeroSections(index: FaqIndex, heroKey: string): FaqHeroSections {
  const list = index.byHero.get(heroKey) ?? [];
  const own: FaqEntry[] = [];
  const cards: FaqEntry[] = [];
  const interactions: FaqEntry[] = [];

  for (const entry of list) {
    if (entry.heroKeys.length === 2) {
      interactions.push(entry);
      continue;
    }
    if (entry.cards.length) cards.push(entry);
    else own.push(entry);
  }

  const opponents: FaqPair[] = [];
  for (const pair of index.pairs) {
    const keyA = identityKey(pair.a);
    const keyB = identityKey(pair.b);
    if (keyA !== heroKey && keyB !== heroKey) continue;
    const other = keyA === heroKey ? pair.b : pair.a;
    opponents.push({ a: pair.a, b: other, count: pair.count });
  }
  opponents.sort((a, b) => b.count - a.count || a.b.localeCompare(b.b, 'ru'));

  return { own, cards, interactions, opponents };
}

/** The clarifications that connect exactly two heroes, in any order. */
export function faqPairEntries(index: FaqIndex, keyA: string, keyB: string): FaqEntry[] {
  return index.byPair.get(faqPairKey(keyA, keyB)) ?? [];
}
