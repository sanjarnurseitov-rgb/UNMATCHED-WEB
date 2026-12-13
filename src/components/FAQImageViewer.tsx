'use client';

/**
 * Large image viewer for the FAQ pictures.
 *
 * The pictures explain how several cards interact, so they are shown at their
 * original proportions — nothing is cropped. The viewer supports zooming,
 * panning, step-by-step navigation, the keyboard and touch.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FaqImage } from '@/lib/faq-types';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.5;

interface Props {
  images: FaqImage[];
  /** Index of the image that was opened. */
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

export function FAQImageViewer({ images, index, onClose, onIndexChange }: Props) {
  const [mounted, setMounted] = useState(false);
  const [scale, setScale] = useState(MIN_SCALE);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => setMounted(true), []);

  const image = images[index];

  const reset = useCallback(() => {
    setScale(MIN_SCALE);
    setOffset({ x: 0, y: 0 });
  }, []);

  const zoom = useCallback((delta: number) => {
    setScale((current) => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current + delta));
      if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const go = useCallback(
    (delta: number) => {
      if (images.length < 2) return;
      onIndexChange((index + delta + images.length) % images.length);
      reset();
    },
    [images.length, index, onIndexChange, reset],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        go(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(-1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoom(ZOOM_STEP);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoom(-ZOOM_STEP);
      } else if (event.key === '0') {
        event.preventDefault();
        reset();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [go, onClose, reset, zoom]);

  useEffect(() => {
    setFailed(false);
  }, [index]);

  if (!mounted || !image) return null;

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (scale <= MIN_SCALE) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    setOffset({
      x: state.originX + (event.clientX - state.startX),
      y: state.originY + (event.clientY - state.startY),
    });
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey && Math.abs(event.deltaY) < 2) return;
    zoom(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  };

  return createPortal(
    <>
      <div className="modal-overlay bg-black/85 backdrop-blur-sm" onClick={onClose} />
      <div
        className="modal-panel panel modal-animated flex max-w-6xl flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="Просмотр изображения"
      >
        <header className="flex items-center justify-between gap-3 border-b border-ink-700 px-4 py-3">
          <span className="truncate text-xs text-parch-400">
            {images.length > 1 ? `Изображение ${index + 1} из ${images.length}` : 'Изображение'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => zoom(-ZOOM_STEP)}
              disabled={scale <= MIN_SCALE}
              aria-label="Уменьшить"
              title="Уменьшить (-)"
            >
              −
            </button>
            <span className="w-14 text-center text-xs tabular-nums text-parch-400">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={() => zoom(ZOOM_STEP)}
              disabled={scale >= MAX_SCALE}
              aria-label="Увеличить"
              title="Увеличить (+)"
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-ghost px-2.5 py-1.5 text-xs"
              onClick={reset}
              disabled={scale === MIN_SCALE}
              title="Сбросить масштаб (0)"
            >
              Сброс
            </button>
            <button
              type="button"
              className="btn btn-ghost px-2.5 py-1.5"
              onClick={onClose}
              aria-label="Закрыть"
              title="Закрыть (Esc)"
            >
              ✕
            </button>
          </div>
        </header>

        <div
          className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-ink-950/60 p-3 sm:p-6"
          onWheel={onWheel}
        >
          {images.length > 1 ? (
            <button
              type="button"
              className="btn btn-ghost absolute left-2 z-10 px-3 py-2 text-sm"
              onClick={() => go(-1)}
              aria-label="Предыдущее изображение"
              title="Предыдущее (←)"
            >
              ←
            </button>
          ) : null}

          {failed ? (
            <div className="px-6 text-center">
              <p className="text-sm text-parch-300">Не удалось загрузить изображение</p>
              <p className="mt-1 break-all text-xs text-parch-500">{image.url}</p>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.url}
              alt={image.caption ?? 'Изображение к разъяснению'}
              onError={() => setFailed(true)}
              draggable={false}
              style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
              className={`max-h-full max-w-full select-none object-contain transition-transform ${
                scale > MIN_SCALE ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          )}

          {images.length > 1 ? (
            <button
              type="button"
              className="btn btn-ghost absolute right-2 z-10 px-3 py-2 text-sm"
              onClick={() => go(1)}
              aria-label="Следующее изображение"
              title="Следующее (→)"
            >
              →
            </button>
          ) : null}
        </div>

        {image.caption ? (
          <footer className="border-t border-ink-700 px-4 py-2.5">
            <p className="text-center text-xs text-parch-400">{image.caption}</p>
          </footer>
        ) : null}
      </div>
    </>,
    document.body,
  );
}
