'use client';

/**
 * A small, safe Markdown renderer for the FAQ answers.
 *
 * The answers come from a spreadsheet, so they are untrusted input. This
 * renderer never touches `dangerouslySetInnerHTML`: it builds React
 * elements, so no HTML and no script from the sheet can ever reach the
 * browser. Only a fixed set of inline marks is understood:
 *
 *   **жирный**      *курсив*      _курсив_      `код`
 *   [текст](ссылка)
 *
 * Blocks: paragraphs, bullet lists ("- ", "* ", "• ") and numbered lists
 * ("1. "). A single line break inside a paragraph is kept as a line break,
 * so the author's formatting survives the trip from the spreadsheet.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { FaqEntry } from '@/lib/faq-types';
import { isSafeUrl } from '@/lib/faq';

type References = {
  entries: ReadonlyMap<string, FaqEntry>;
  show: (entry: FaqEntry) => void;
};

const ReferenceContext = createContext<References | null>(null);

export function findFaqNumber(entries: References['entries'], value: string) {
  const match = /^(?:FAQ[ \t-]*)?[№#]?\s*(\d+)$/i.exec(value.trim());
  if (!match) return undefined;
  const digits = match[1];
  return entries.get('FAQ' + digits) ?? entries.get('FAQ' + digits.padStart(3, '0'));
}

function faqHref(entry: FaqEntry) {
  return '/faq?id=' + encodeURIComponent(entry.id);
}

/** Keep the page, its filters and the expanded answer mounted while reading a reference. */
export function FaqReferences({
  entries, children,
}: {
  entries: References['entries'];
  children: ReactNode;
}) {
  const [trail, setTrail] = useState<FaqEntry[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = trail[trail.length - 1];

  function show(entry: FaqEntry) {
    setTrail((old) => {
      const previous = old.findIndex((item) => item.id === entry.id);
      return previous < 0 ? [...old, entry] : old.slice(0, previous + 1);
    });
  }

  useEffect(() => {
    const el = dialog.current;
    if (!el || !active) return;
    if (!el.open) el.showModal();
    el.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [active]);

  return (
    <ReferenceContext.Provider value={{ entries, show }}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="faq-preview-heading"
        onClose={() => setTrail([])}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[82dvh] w-[min(42rem,94vw)] overflow-y-auto overscroll-contain rounded-xl border border-ink-500 bg-ink-900 p-0 text-parch-100 shadow-2xl backdrop:bg-black/70"
      >
        {active && (
          <div>
            <div className="sticky top-0 flex items-center gap-3 border-b border-ink-600 bg-ink-850 px-4 py-3">
              {trail.length > 1 && (
                <button type="button" className="btn btn-ghost px-2 py-2 text-xs"
                  onClick={() => setTrail((old) => old.slice(0, -1))}>← Назад</button>
              )}
              <span className="text-sm font-bold text-gold-300">{active.id}</span>
              <button type="button" className="btn btn-ghost ml-auto px-3 py-2 text-xs"
                onClick={() => dialog.current?.close()}>Закрыть ×</button>
            </div>
            <div className="space-y-4 p-4 sm:p-6">
              <h2 ref={heading} id="faq-preview-heading" tabIndex={-1}
                className="text-lg font-bold leading-snug outline-none">{active.question}</h2>
              {active.status === 'disputed' && (
                <p className="text-sm text-crimson-400">Спорно · трактовка обсуждается</p>
              )}
              <Markdown text={active.answer} />
              <a href={faqHref(active)} target="_blank" rel="noopener noreferrer"
                className="inline-block text-sm font-semibold text-gold-300 underline underline-offset-4">
                Открыть вопрос целиком в новой вкладке ↗
              </a>
            </div>
          </div>
        )}
      </dialog>
    </ReferenceContext.Provider>
  );
}

function renderReferences(text: string, refs: References | null): ReactNode {
  if (!refs || !/FAQ/i.test(text)) return text;
  return text.split(/(https?:\/\/\S+|\bFAQ[ \t-]*[№#]?[ \t]*\d+\b)/gi).map((part, i) => {
    const item = i % 2 && /^FAQ/i.test(part) ? findFaqNumber(refs.entries, part) : undefined;
    if (!item) return part;
    return (
      <a key={i} href={faqHref(item)} title={item.question} aria-haspopup="dialog"
        aria-label={item.id + ' — ' + item.question}
        className="whitespace-nowrap rounded border border-gold-400/30 bg-gold-400/10 px-1 font-semibold text-gold-300 underline underline-offset-2 hover:bg-gold-400/20 focus-visible:ring-2 focus-visible:ring-gold-400"
        onClick={(event) => {
          if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
              typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
          event.preventDefault();
          refs.show(item);
        }}>
        {part}
      </a>
    );
  });
}

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]]+\]\([^)\s]+\))/g;

/** Render the inline marks of one line. */
function renderInline(text: string, keyPrefix: string, refs: References | null): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let counter = 0;

  INLINE_PATTERN.lastIndex = 0;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(renderReferences(text.slice(lastIndex, match.index), refs));
    const token = match[0];
    const key = `${keyPrefix}-${counter}`;
    counter += 1;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-parch-100">
          {renderReferences(token.slice(2, -2), refs)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-ink-800 px-1 py-0.5 font-mono text-[0.85em] text-gold-300"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[') && token.includes('](')) {
      const split = token.indexOf('](');
      const label = token.slice(1, split);
      const href = token.slice(split + 2, -1);
      if (isSafeUrl(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gold-400 underline decoration-gold-500/40 underline-offset-2 transition-colors hover:text-gold-300"
          >
            {label}
          </a>,
        );
      } else {
        // An unsafe protocol is not a link — it stays plain text.
        nodes.push(token);
      }
    } else {
      // *курсив* или _курсив_
      nodes.push(
        <em key={key} className="italic">
          {renderReferences(token.slice(1, -1), refs)}
        </em>,
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) nodes.push(renderReferences(text.slice(lastIndex), refs));
  return nodes;
}

interface Block {
  type: 'paragraph' | 'bullets' | 'numbers';
  lines: string[];
}

function splitBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: Block[] = [];
  let current: Block | null = null;

  const flush = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flush();
      continue;
    }

    const bullet = trimmed.match(/^(?:[-*•])\s+(.*)$/);
    if (bullet) {
      if (!current || current.type !== 'bullets') {
        flush();
        current = { type: 'bullets', lines: [] };
      }
      current.lines.push(bullet[1]);
      continue;
    }

    const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (numbered) {
      if (!current || current.type !== 'numbers') {
        flush();
        current = { type: 'numbers', lines: [] };
      }
      current.lines.push(numbered[1]);
      continue;
    }

    if (current && current.type === 'paragraph') {
      current.lines.push(line);
    } else {
      flush();
      current = { type: 'paragraph', lines: [line] };
    }
  }

  flush();
  return blocks;
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const refs = useContext(ReferenceContext);
  const blocks = splitBlocks(text ?? '');

  if (!blocks.length) {
    return <div className={className} />;
  }

  return (
    <div className={`space-y-2 text-sm leading-relaxed text-parch-200 ${className}`}>
      {blocks.map((block, index) => {
        if (block.type === 'bullets') {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5 marker:text-gold-500/70">
              {block.lines.map((line, lineIndex) => (
                <li key={lineIndex}>{renderInline(line, `b${index}-${lineIndex}`, refs)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === 'numbers') {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-5 marker:text-gold-500/70">
              {block.lines.map((line, lineIndex) => (
                <li key={lineIndex}>{renderInline(line, `n${index}-${lineIndex}`, refs)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={index}>
            {block.lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {renderInline(line, `p${index}-${lineIndex}`, refs)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
