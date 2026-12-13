'use client';

/**
 * One FAQ clarification.
 *
 * The card is collapsed by default: the question, the heroes, the category,
 * the cards, the status and the number of pictures are enough to recognise
 * it. Expanding it shows the full answer with its pictures.
 */
import { useEffect, useState } from 'react';
import { faqStatusLabel } from '@/lib/faq';
import type { FaqEntry } from '@/lib/faq-types';
import { Chip } from './ui';
import { FAQImageViewer } from './FAQImageViewer';
import { Markdown } from './Markdown';

const MODE_LABEL: Record<string, string> = {
  all: 'Все режимы',
  '1v1': '1 vs 1',
  '2v2': '2 vs 2',
};

export function FAQEntryCard({
  entry,
  open: controlledOpen,
  onOpenChange,
}: {
  entry: FaqEntry;
  /** Controlled open state (used by the direct links). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const open = controlledOpen ?? internalOpen;

  const toggle = () => {
    const next = !open;
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copyLink = async () => {
    const url =
      typeof window === 'undefined'
        ? '/faq?id=' + encodeURIComponent(entry.id)
        : window.location.origin + '/faq?id=' + encodeURIComponent(entry.id);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement('textarea');
        field.value = url;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        document.execCommand('copy');
        document.body.removeChild(field);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const disputed = entry.status === 'disputed';

  return (
    <article
      id={'faq-' + entry.id}
      className={`overflow-hidden rounded-xl border bg-white/[0.03] transition-colors ${
        disputed
          ? 'border-crimson-500/30 bg-crimson-500/[0.04]'
          : 'border-white/5 hover:bg-white/[0.06]'
      }`}
    >
      <h3 className="m-0 min-w-0 max-w-full sm:max-w-[560px]">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={'faq-body-' + entry.id}
          className="flex w-full items-start gap-3 px-3.5 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
        >
          <span
            aria-hidden
            className={`mt-1 shrink-0 text-xs transition-transform ${
              open ? 'rotate-90 text-gold-400' : 'text-parch-500'
            }`}
          >
            ▶
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug text-parch-100">
              {entry.question}
            </span>

            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {entry.hero1 ? (
                <Chip tone="azure" title="Герой 1">
                  {entry.hero1}
                </Chip>
              ) : null}
              {entry.hero2 ? (
                <>
                  <span aria-hidden className="text-[0.7rem] text-parch-600">
                    и
                  </span>
                  <Chip tone="azure" title="Герой 2">
                    {entry.hero2}
                  </Chip>
                </>
              ) : null}
              {entry.category ? (
                <Chip tone="neutral" title="Категория">
                  {entry.category}
                </Chip>
              ) : null}
              {entry.cards.map((card) => (
                <Chip key={card} tone="gold" title="Карта">
                  {card}
                </Chip>
              ))}
              <Chip
                tone={disputed ? 'crimson' : 'emerald'}
                title={disputed ? 'Трактовка обсуждается' : 'Подтверждённое разъяснение'}
              >
                {faqStatusLabel(entry.status)}
              </Chip>
              {entry.images.length ? (
                <Chip tone="neutral" title="Количество изображений">
                  {entry.images.length} фото
                </Chip>
              ) : null}
            </span>
          </span>
        </button>
      </h3>

      {open ? (
        <div id={'faq-body-' + entry.id} className="border-t border-white/5 px-3.5 pb-4 pt-3">
          {disputed ? (
            <p className="mb-3 rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-3 py-2 text-xs text-crimson-400">
              Эта трактовка пока обсуждается — она может измениться.
            </p>
          ) : null}

          <Markdown text={entry.answer} />

          {entry.images.length ? (
            <div className="mt-4">
              <p className="stat-label">Изображения</p>
              <div className="mt-2 flex flex-wrap items-start gap-4">
                {entry.images.map((image, index) => (
                  <figure key={image.url + index} className="m-0 min-w-0 max-w-full sm:max-w-[560px]">
                    <button
                      type="button"
                      onClick={() => setViewerIndex(index)}
                      className="block w-fit max-w-full overflow-hidden rounded-lg border border-ink-600 bg-transparent transition-colors hover:border-gold-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                      aria-label={'Открыть изображение: ' + (image.caption ?? 'без подписи')}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.url}
                        alt={image.caption ?? 'Изображение к разъяснению'}
                        loading="lazy"
                        className="block h-auto w-auto max-h-[420px] max-w-full object-contain"
                      />
                    </button>
                    {image.caption ? (
                      <figcaption className="mt-1.5 text-xs text-parch-500">
                        {image.caption}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            </div>
          ) : null}

          <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="shrink-0 text-parch-600">Источник:</dt>
              <dd className="min-w-0 text-parch-300">
                {entry.sourceUrl ? (
                  <a
                    href={entry.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gold-400 underline decoration-gold-500/40 underline-offset-2 hover:text-gold-300"
                  >
                    {entry.source}
                  </a>
                ) : (
                  (entry.source ?? '—')
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-parch-600">Обновлено:</dt>
              <dd className="text-parch-300">{entry.updatedDisplay ?? '—'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-parch-600">Режим:</dt>
              <dd className="text-parch-300">{MODE_LABEL[entry.mode] ?? 'Все режимы'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-parch-600">ID:</dt>
              <dd className="text-parch-300">{entry.id}</dd>
            </div>
            {entry.tags.length ? (
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <dt className="shrink-0 text-parch-600">Теги:</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <Chip key={tag} tone="neutral">
                      {tag}
                    </Chip>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={copyLink}>
              {copied ? 'Ссылка скопирована' : 'Копировать ссылку'}
            </button>
            {copied ? (
              <span className="text-xs text-emerald-400" role="status">
                Готово — ссылка в буфере обмена
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {viewerIndex !== null ? (
        <FAQImageViewer
          images={entry.images}
          index={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onIndexChange={setViewerIndex}
        />
      ) : null}
    </article>
  );
}
