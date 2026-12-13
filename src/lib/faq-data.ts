/**
 * FAQ data loader.
 *
 * Reads the two FAQ tabs of the spreadsheet, turns them into entries with
 * their images and builds the payload the page works with.
 *
 * The FAQ is completely independent from the statistics: if a tab is missing
 * or the sheet cannot be reached, only the FAQ page reports the problem —
 * the dashboard, the matchups and the history keep working.
 */
import { loadHeroReference } from './data';
import {
  attachFaqImages,
  buildFaqIndex,
  isPublishedStatus,
  parseFaqImagesSheet,
  parseFaqSheet,
} from './faq';
import { identityKey, isHomebrew } from './normalize';
import { readFaqCached, readFaqImagesCached, selectedSource } from './sheets';
import type { FaqHero, FaqLoadResult, FaqPayload } from './faq-types';
import type { HeroEntry } from './types';

/**
 * Load the FAQ.
 *
 * Returns the payload plus the state of the read:
 *   ok    — the tab was read (it may still hold zero published entries)
 *   empty — there is no FAQ tab or it holds no rows yet
 *   error — the sheet could not be read at all
 */
export async function loadFaqPayload(): Promise<FaqLoadResult> {
  let faqRows: string[][];
  let imageRows: string[][];

  try {
    [faqRows, imageRows] = await Promise.all([readFaqCached(), readFaqImagesCached()]);
  } catch (error) {
    console.error('[faq] не удалось прочитать вкладки FAQ:', error);
    return {
      payload: null,
      state: 'error',
      message: 'Не удалось загрузить разъяснения из таблицы. Попробуйте обновить страницу.',
    };
  }

  const parsed = parseFaqSheet(faqRows);
  const parsedImages = parseFaqImagesSheet(imageRows);

  const diagnostics = {
    ...parsed.diagnostics,
    invalidImageUrls: parsedImages.diagnostics.invalidImageUrls,
    orphanImages: 0,
  };

  if (parsed.diagnostics.duplicateIds.length) {
    console.warn(
      '[faq] повторяющиеся ID в таблице FAQ (первая строка побеждает):',
      parsed.diagnostics.duplicateIds.join(', '),
    );
  }
  if (parsed.diagnostics.skippedRows) {
    console.warn('[faq] пропущено строк без обязательных полей:', parsed.diagnostics.skippedRows);
  }
  if (parsed.diagnostics.unknownStatuses) {
    console.warn(
      '[faq] строки с неизвестным статусом (не публикуются):',
      parsed.diagnostics.unknownStatuses,
    );
  }
  if (parsedImages.diagnostics.invalidImageUrls) {
    console.warn(
      '[faq] изображения с небезопасным URL (пропущены):',
      parsedImages.diagnostics.invalidImageUrls,
    );
  }

  // Only confirmed and disputed rulings reach the website.
  const published = parsed.entries.filter((entry) => isPublishedStatus(entry.status));
  diagnostics.published = published.length;
  diagnostics.hidden = parsed.entries.length - published.length;

  // Images of unpublished entries are dropped together with the entry.
  const { orphanImages } = attachFaqImages(published, parsedImages.images);
  diagnostics.orphanImages = orphanImages;

  const index = buildFaqIndex(published);

  // The hero reference of the whole app — including heroes that never
  // appeared in a recorded match.
  let referenceHeroes: HeroEntry[] = [];
  try {
    referenceHeroes = await loadHeroReference();
  } catch (error) {
    console.error('[faq] не удалось загрузить справочник героев:', error);
  }

  const counts = new Map<string, number>();
  for (const entry of published) {
    for (const key of entry.heroKeys) counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const heroes: FaqHero[] = referenceHeroes.map((hero) => {
    const key = identityKey(hero.name);
    return {
      name: hero.name,
      key,
      image: hero.image ?? null,
      homebrew: hero.homebrew,
      entries: counts.get(key) ?? 0,
    };
  });

  // Heroes that only exist in the FAQ records are added as well.
  const known = new Set(heroes.map((hero) => hero.key));
  for (const [key, name] of index.heroNames) {
    if (known.has(key)) continue;
    known.add(key);
    heroes.push({
      name,
      key,
      image: null,
      homebrew: isHomebrew(name),
      entries: counts.get(key) ?? 0,
    });
  }
  heroes.sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  const payload: FaqPayload = {
    entries: published,
    heroes,
    pairs: index.pairs,
    facets: {
      categories: index.categories,
      cards: index.cards,
      tags: index.tags,
    },
    meta: {
      source: selectedSource(),
      fetchedAt: new Date().toISOString(),
      total: published.length,
      heroCount: heroes.filter((hero) => hero.entries > 0).length,
      lastUpdated: index.lastUpdated,
    },
    diagnostics,
  };

  return {
    payload,
    state: parsed.entries.length === 0 ? 'empty' : 'ok',
    message:
      parsed.entries.length === 0
        ? 'В таблице FAQ пока нет ни одной записи.'
        : null,
  };
}
