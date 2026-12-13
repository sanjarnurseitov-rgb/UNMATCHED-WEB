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
import type { ReactNode } from 'react';
import { isSafeUrl } from '@/lib/faq';

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]]+\]\([^)\s]+\))/g;

/** Render the inline marks of one line. */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let counter = 0;

  INLINE_PATTERN.lastIndex = 0;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${counter}`;
    counter += 1;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-parch-100">
          {token.slice(2, -2)}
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
          {token.slice(1, -1)}
        </em>,
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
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
                <li key={lineIndex}>{renderInline(line, `b${index}-${lineIndex}`)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === 'numbers') {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-5 marker:text-gold-500/70">
              {block.lines.map((line, lineIndex) => (
                <li key={lineIndex}>{renderInline(line, `n${index}-${lineIndex}`)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={index}>
            {block.lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {renderInline(line, `p${index}-${lineIndex}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
