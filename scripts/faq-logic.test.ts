/**
 * Tests of the FAQ logic: parsing, publication statuses, hero matching,
 * filtering and image relationships.
 *
 * They run on Node's built-in test runner — no extra dependency:
 *
 *   npm test
 *
 * The TypeScript sources are compiled first (see tsconfig.test.json), so the
 * tests exercise exactly the code the website runs.
 */
import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import {
  attachFaqImages,
  buildFaqIndex,
  emptyFaqFilters,
  extractUrl,
  faqGeneralEntries,
  faqHeroSections,
  faqInteractionEntries,
  faqPairEntries,
  faqPairKey,
  faqStateFromParams,
  faqStatusLabel,
  filterFaqEntries,
  hasActiveFilters,
  isPublishedStatus,
  isSafeUrl,
  parseFaqDate,
  parseFaqImagesSheet,
  parseFaqMode,
  parseFaqSheet,
  parseFaqStatus,
  searchKey,
  sortFaqEntries,
  splitList,
} from '../src/lib/faq';

const HEADER = [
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
];

/** One row of the FAQ tab. */
function row(
  id: string,
  hero1: string,
  hero2: string,
  category: string,
  cards: string,
  question: string,
  answer: string,
  source: string,
  status: string,
  date: string,
  mode: string,
  tags: string,
  order: string,
): string[] {
  return [id, hero1, hero2, category, cards, question, answer, source, status, date, mode, tags, order];
}

const SAMPLE = [
  HEADER,
  row('FAQ001', 'Царь Леонид', '', 'Отмена эффектов', '', 'Может ли Леонид отменить эффект?', 'Нет.', 'Доп. правила', 'Подтверждено', '2026-12-13', 'Все', 'отмена; способность', '1'),
  row('FAQ002', 'Царь Леонид', 'Алиса', 'Взаимодействие героев', 'Фермопилы', 'Как они взаимодействуют?', 'Так.', '', 'Спорно', '13.12.2026', '1 vs 1', 'пара', '2'),
  row('FAQ003', '', '', 'Общие правила', '', 'Когда действует отмена?', 'В текущую фазу.', '', 'Подтверждено', '2026-01-02', 'Все', '', '3'),
  row('FAQ004', 'Царь Леонид', '', 'Урон', 'Фермопилы; Последний рубеж', 'Сколько урона?', 'Столько-то.', '', 'Подтверждено', '2026-03-04', '2 vs 2', 'урон', '4'),
];

test('searchKey folds the case, "ё" and extra spaces', () => {
  assert.equal(searchKey('  ЧЁРНАЯ   Пантера '), 'черная пантера');
});

test('splitList splits by a semicolon and drops the blanks', () => {
  assert.deepEqual(splitList('Фермопилы; Последний рубеж ;;'), ['Фермопилы', 'Последний рубеж']);
  assert.deepEqual(splitList(''), []);
});

test('isSafeUrl accepts only http and https', () => {
  assert.equal(isSafeUrl('https://example.com/a.png'), true);
  assert.equal(isSafeUrl('http://example.com/a.png'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:image/png;base64,AAA'), false);
  assert.equal(isSafeUrl('/relative/path.png'), false);
  assert.equal(isSafeUrl(''), false);
});

test('extractUrl finds a link inside a text and ignores unsafe ones', () => {
  assert.equal(extractUrl('Официальный FAQ https://example.com/faq'), 'https://example.com/faq');
  assert.equal(extractUrl('Правила (см. https://example.com/rules).'), 'https://example.com/rules');
  assert.equal(extractUrl('Правила javascript:alert(1)'), null);
  assert.equal(extractUrl('Источник отсутствует'), null);
});

test('parseFaqStatus knows the four supported statuses', () => {
  assert.equal(parseFaqStatus('Подтверждено'), 'confirmed');
  assert.equal(parseFaqStatus('подтверждено'), 'confirmed');
  assert.equal(parseFaqStatus('Спорно'), 'disputed');
  assert.equal(parseFaqStatus('Черновик'), 'draft');
  assert.equal(parseFaqStatus('Архив'), 'archived');
  assert.equal(parseFaqStatus('Выясняется'), null);
  assert.equal(parseFaqStatus(''), null);
});

test('only confirmed and disputed are published', () => {
  assert.equal(isPublishedStatus('confirmed'), true);
  assert.equal(isPublishedStatus('disputed'), true);
  assert.equal(isPublishedStatus('draft'), false);
  assert.equal(isPublishedStatus('archived'), false);
  assert.equal(faqStatusLabel('confirmed'), 'Подтверждено');
  assert.equal(faqStatusLabel('disputed'), 'Спорно');
});

test('parseFaqMode understands every spelling of the separator', () => {
  assert.equal(parseFaqMode('Все'), 'all');
  assert.equal(parseFaqMode(''), 'all');
  assert.equal(parseFaqMode('1v1'), '1v1');
  assert.equal(parseFaqMode('1 vs 1'), '1v1');
  assert.equal(parseFaqMode('1 на 1'), '1v1');
  assert.equal(parseFaqMode('1х1'), '1v1');
  assert.equal(parseFaqMode('2v2'), '2v2');
  assert.equal(parseFaqMode('2 vs 2'), '2v2');
  assert.equal(parseFaqMode('2 на 2'), '2v2');
});

test('parseFaqDate reads both formats and rejects broken dates', () => {
  assert.deepEqual(parseFaqDate('2026-12-13'), { iso: '2026-12-13', display: '13.12.2026' });
  assert.deepEqual(parseFaqDate('13.12.2026'), { iso: '2026-12-13', display: '13.12.2026' });
  assert.deepEqual(parseFaqDate(''), { iso: null, display: null });
  assert.deepEqual(parseFaqDate('не дата'), { iso: null, display: null });
  assert.deepEqual(parseFaqDate('2026-13-45'), { iso: null, display: null });
});

test('parseFaqSheet reads every column and counts the problems', () => {
  const { entries, diagnostics } = parseFaqSheet([
    ...SAMPLE,
    row('FAQ005', 'Царь Леонид', '', '', '', 'Черновик', 'Ответ', '', 'Черновик', '', 'Все', '', '5'),
    row('FAQ006', 'Царь Леонид', '', '', '', 'Архив', 'Ответ', '', 'Архив', '', 'Все', '', '6'),
    row('FAQ007', 'Царь Леонид', '', '', '', 'Неизвестный статус', 'Ответ', '', 'Выясняется', '', 'Все', '', '7'),
    row('FAQ001', 'Царь Леонид', '', '', '', 'Дубликат', 'Ответ', '', 'Подтверждено', '', 'Все', '', '8'),
    row('', 'Царь Леонид', '', '', '', 'Без ID', 'Ответ', '', 'Подтверждено', '', 'Все', '', '9'),
  ]);

  // The parser keeps every row with a known status — the publication
  // filter is a separate step, exactly like in the data loader.
  assert.equal(entries.length, 6, 'the rows with a known status are kept');
  assert.deepEqual(
    entries.map((entry) => entry.id),
    ['FAQ001', 'FAQ002', 'FAQ003', 'FAQ004', 'FAQ005', 'FAQ006'],
  );
  const published = entries.filter((entry) => isPublishedStatus(entry.status));
  assert.deepEqual(
    published.map((entry) => entry.id),
    ['FAQ001', 'FAQ002', 'FAQ003', 'FAQ004'],
    'only the confirmed and disputed rows reach the website',
  );
  assert.deepEqual(
    entries.filter((entry) => !isPublishedStatus(entry.status)).map((entry) => entry.id),
    ['FAQ005', 'FAQ006'],
    'the draft and the archived row are kept by the parser but never published',
  );

  const first = entries[0];
  assert.equal(first.hero1, 'Царь Леонид');
  assert.equal(first.hero2, null);
  assert.deepEqual(first.heroKeys, ['царь леонид']);
  assert.equal(first.category, 'Отмена эффектов');
  assert.deepEqual(first.cards, []);
  assert.equal(first.status, 'confirmed');
  assert.equal(first.updatedAt, '2026-12-13');
  assert.equal(first.updatedDisplay, '13.12.2026');
  assert.equal(first.mode, 'all');
  assert.deepEqual(first.tags, ['отмена', 'способность']);
  assert.equal(first.order, 1);

  assert.deepEqual(entries[1].cards, ['Фермопилы']);
  assert.deepEqual(entries[1].heroKeys, ['царь леонид', 'алиса']);
  assert.equal(entries[1].status, 'disputed');
  assert.equal(entries[1].mode, '1v1');
  assert.deepEqual(entries[3].cards, ['Фермопилы', 'Последний рубеж']);

  assert.deepEqual(diagnostics.duplicateIds, ['FAQ001']);
  assert.equal(diagnostics.unknownStatuses, 1);
  assert.equal(diagnostics.skippedRows, 1);
});

test('the header row is found by name, the columns may be reordered', () => {
  const swapped = [
    ['Вопрос', 'ID', 'Ответ', 'Статус'],
    ['Вопрос без ID', 'FAQ010', 'Ответ', 'Подтверждено'],
  ];
  const { entries } = parseFaqSheet(swapped);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, 'FAQ010');
  assert.equal(entries[0].question, 'Вопрос без ID');
  assert.equal(entries[0].answer, 'Ответ');
  assert.equal(entries[0].status, 'confirmed');
});

test('a table without a header falls back to the documented order', () => {
  const { entries } = parseFaqSheet([
    row('FAQ020', 'Алиса', '', 'Урон', '', 'Вопрос', 'Ответ', '', 'Подтверждено', '', 'Все', '', '1'),
  ]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, 'FAQ020');
  assert.equal(entries[0].hero1, 'Алиса');
});

test('the search text covers the question, the answer, the hero, the card and the tags', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  assert.ok(entries[0].searchText.includes('леонид'));
  assert.ok(entries[0].searchText.includes('отмена'));
  assert.ok(entries[3].searchText.includes('фермопилы'));
  assert.ok(entries[0].searchText.includes('способность'));
  assert.ok(entries[0].searchText.includes('доп. правила'));
});

test('parseFaqImagesSheet drops the unsafe URLs', () => {
  const { images, diagnostics } = parseFaqImagesSheet([
    ['ID вопроса', 'URL изображения', 'Подпись', 'Порядок'],
    ['FAQ001', 'https://example.com/a.png', 'Паспорт героя', '1'],
    ['FAQ001', 'https://steamuserimages-a.akamaihd.net/b.png', '', '2'],
    ['FAQ002', 'javascript:alert(1)', 'Небезопасная', '3'],
    ['FAQ002', 'data:image/png;base64,AAA', 'Ещё небезопасная', '4'],
  ]);
  assert.equal(images.length, 2);
  assert.equal(images[0].caption, 'Паспорт героя');
  assert.equal(images[0].order, 1);
  assert.equal(images[1].caption, null);
  assert.equal(diagnostics.invalidImageUrls, 2);
});

test('attachFaqImages ignores the orphans and sorts by the order', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const { images } = parseFaqImagesSheet([
    ['ID вопроса', 'URL изображения', 'Подпись', 'Порядок'],
    ['FAQ001', 'https://example.com/b.png', 'Вторая', '2'],
    ['FAQ001', 'https://example.com/a.png', 'Первая', '1'],
    ['FAQ404', 'https://example.com/orphan.png', 'Сирота', '1'],
  ]);
  const { orphanImages } = attachFaqImages(entries, images);
  assert.equal(orphanImages, 1);
  assert.equal(entries[0].images.length, 2);
  assert.equal(entries[0].images[0].caption, 'Первая');
  assert.equal(entries[0].images[1].caption, 'Вторая');
  assert.equal(entries[1].images.length, 0);
});

test('the pair key does not depend on the order of the heroes', () => {
  assert.equal(faqPairKey('царь леонид', 'алиса'), faqPairKey('алиса', 'царь леонид'));
});

test('the index finds an entry by ID, by hero and by pair', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);

  assert.equal(index.byId.get('FAQ001')?.question, 'Может ли Леонид отменить эффект?');
  assert.equal(index.byHero.get('царь леонид')?.length, 3);
  assert.equal(index.byHero.get('алиса')?.length, 1);
  assert.equal(index.byPair.get(faqPairKey('царь леонид', 'алиса'))?.length, 1);
  assert.deepEqual(index.categories, ['Взаимодействие героев', 'Общие правила', 'Отмена эффектов', 'Урон']);
  assert.deepEqual(index.cards, ['Последний рубеж', 'Фермопилы']);
  assert.deepEqual(index.tags, ['отмена', 'пара', 'способность', 'урон']);
  assert.equal(index.lastUpdated, '2026-12-13');
  assert.equal(index.heroNames.get('царь леонид'), 'Царь Леонид');
});

test('one row about two heroes is found from both sides', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);

  const forLeonid = faqPairEntries(index, 'царь леонид', 'алиса');
  const forAlice = faqPairEntries(index, 'алиса', 'царь леонид');
  assert.equal(forLeonid.length, 1);
  assert.deepEqual(
    forLeonid.map((entry) => entry.id),
    forAlice.map((entry) => entry.id),
  );
  assert.equal(forLeonid[0].id, 'FAQ002');

  assert.equal(faqPairEntries(index, 'царь леонид', 'домино').length, 0);
});

test('the interactions and the general rules are separated', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);

  assert.deepEqual(
    faqInteractionEntries(index).map((entry) => entry.id),
    ['FAQ002'],
  );
  assert.deepEqual(
    faqGeneralEntries(index).map((entry) => entry.id),
    ['FAQ003'],
  );
});

test('the hero page splits the entries into its sections', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);
  const sections = faqHeroSections(index, 'царь леонид');

  assert.deepEqual(
    sections.own.map((entry) => entry.id),
    ['FAQ001'],
  );
  assert.deepEqual(
    sections.cards.map((entry) => entry.id),
    ['FAQ004'],
  );
  assert.deepEqual(
    sections.interactions.map((entry) => entry.id),
    ['FAQ002'],
  );
  assert.deepEqual(
    sections.opponents.map((pair) => pair.b),
    ['Алиса'],
  );
  assert.equal(sections.opponents[0].count, 1);
});

test('the filters combine and the empty state is empty', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);

  const byQuery = filterFaqEntries(index, { ...emptyFaqFilters(), query: 'фермопилы' });
  assert.equal(byQuery.length, 2);

  const byCategory = filterFaqEntries(index, { ...emptyFaqFilters(), category: 'урон' });
  assert.deepEqual(
    byCategory.map((entry) => entry.id),
    ['FAQ004'],
  );

  const byCard = filterFaqEntries(index, { ...emptyFaqFilters(), card: 'фермопилы' });
  assert.equal(byCard.length, 2);

  const byStatus = filterFaqEntries(index, { ...emptyFaqFilters(), status: 'disputed' });
  assert.deepEqual(
    byStatus.map((entry) => entry.id),
    ['FAQ002'],
  );

  const byMode = filterFaqEntries(index, { ...emptyFaqFilters(), mode: '1v1' });
  assert.deepEqual(
    byMode.map((entry) => entry.id),
    ['FAQ002'],
  );

  const combined = filterFaqEntries(index, {
    ...emptyFaqFilters(),
    query: 'урон',
    status: 'confirmed',
    mode: '2v2',
  });
  assert.deepEqual(
    combined.map((entry) => entry.id),
    ['FAQ004'],
  );

  assert.equal(filterFaqEntries(index, { ...emptyFaqFilters(), query: 'несуществующий' }).length, 0);
});

test('hasActiveFilters knows when the reset button is needed', () => {
  assert.equal(hasActiveFilters(emptyFaqFilters()), false);
  assert.equal(hasActiveFilters({ ...emptyFaqFilters(), query: '  ' }), false);
  assert.equal(hasActiveFilters({ ...emptyFaqFilters(), query: 'леонид' }), true);
  assert.equal(hasActiveFilters({ ...emptyFaqFilters(), status: 'disputed' }), true);
});

test('the three sortings are predictable', () => {
  const { entries } = parseFaqSheet(SAMPLE);
  const index = buildFaqIndex(entries);
  const all = index.entries;

  assert.deepEqual(
    sortFaqEntries(all, 'order').map((entry) => entry.id),
    ['FAQ001', 'FAQ002', 'FAQ003', 'FAQ004'],
  );
  // FAQ001 and FAQ002 share the date 13.12.2026, so the ID breaks the tie.
  assert.deepEqual(
    sortFaqEntries(all, 'updated').map((entry) => entry.id),
    ['FAQ001', 'FAQ002', 'FAQ004', 'FAQ003'],
  );
  // Alphabetically by the question: «Как…», «Когда…», «Может…», «Сколько…».
  assert.deepEqual(
    sortFaqEntries(all, 'alpha').map((entry) => entry.id),
    ['FAQ002', 'FAQ003', 'FAQ001', 'FAQ004'],
  );
});

test('the state is read from the URL and the bad values are ignored', () => {
  const state = faqStateFromParams({
    id: 'FAQ001',
    hero: 'Царь Леонид',
    opponent: 'Алиса',
    view: 'interactions',
    q: '  отмена  ',
    category: 'Отмена эффектов',
    status: 'disputed',
    mode: '1v1',
    sort: 'updated',
  });

  assert.equal(state.view, 'interactions');
  assert.equal(state.id, 'FAQ001');
  assert.equal(state.hero, 'Царь Леонид');
  assert.equal(state.opponent, 'Алиса');
  assert.equal(state.query, '  отмена  ');
  assert.equal(state.category, 'Отмена эффектов');
  assert.equal(state.status, 'disputed');
  assert.equal(state.mode, '1v1');
  assert.equal(state.sort, 'updated');

  const fallback = faqStateFromParams({ view: 'неизвестно', status: 'что-то', mode: 'x', sort: 'y' });
  assert.equal(fallback.view, 'heroes');
  assert.equal(fallback.status, 'all');
  assert.equal(fallback.mode, 'all');
  assert.equal(fallback.sort, 'order');

  assert.equal(faqStateFromParams({ opponent: 'Алиса' }).view, 'interactions');
});
