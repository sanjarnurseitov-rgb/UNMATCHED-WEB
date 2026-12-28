import { useEffect, useMemo, useRef, useState } from 'react';
import { isPlaceholder } from '@/lib/normalize';
import { latestDayMatches, matchDay, winningSeats } from '@/lib/results';
import type { AppData, Match } from '@/lib/types';
import { HeroAvatar } from './hero-context';
import { PlayerLink } from './player-context';
import styles from './LatestMatches.module.css';

function Side({ match, seats, won }: { match: Match; seats: number[]; won: boolean }) {
  return (
    <div className={styles.side} data-won={won}>
      <div className={styles.result}>{won && (
        <svg aria-hidden="true" width="16" height="14" viewBox="0 0 24 20" fill="currentColor">
          <path d="M1 4l6 5 5-8 5 8 6-5-3 11H4zm3 13h16v2H4z" />
        </svg>
      )}{won ? 'Победа' : 'Поражение'}</div>
      <div className={styles.lineup}>
        {seats.map((seat) => {
          const hero = match.heroes[seat];
          const player = match.players[seat];
          return (
            <div className="min-w-0" key={seat}>
              <HeroAvatar name={hero} size={140} className={styles.portrait} rounded="rounded-md" />
              <div className="mt-2 text-sm font-bold leading-tight">{hero}</div>
              <div className="mt-1 text-xs text-parch-300">
                {player && !isPlaceholder(player) ? <PlayerLink name={player} /> : 'Гость'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MatchCarousel({ games, label }: { games: Match[]; label: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState(false);
  const [backward, setBackward] = useState(false);
  const root = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const count = games.length;
  const duo = games[0].mode === '2v2';
  const delay = duo ? 8000 : 6000;
  const playing = count > 1 && visible && !paused && !hover;

  useEffect(() => {
    const el = root.current;
    if (!el || count < 2) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const respectMotion = () => { if (motion.matches) setPaused(true); };
    respectMotion();
    motion.addEventListener('change', respectMotion);
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', respectMotion);
      document.removeEventListener('visibilitychange', update);
    };
  }, [count]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      setBackward(false);
      setIndex(i => (i + 1) % count);
    }, delay);
    return () => window.clearInterval(timer);
  }, [playing, count, delay]);

  function step(direction: number) {
    setPaused(true);
    setBackward(direction < 0);
    setIndex(i => (i + direction + count) % count);
  }

  return (
    <article ref={root} className={styles.game} data-mode={games[0].mode} aria-label={label}>
      <div className={styles.burst} aria-hidden="true" />
      <div className="relative flex items-center justify-between gap-2">
        <h3 className={styles.mode}>{label}</h3>
        <span className={styles.date}>{matchDay(games[0]) || 'Дата не указана'}</span>
      </div>
      <div className={styles.deck} data-backward={backward}
        onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(true); }}
        onPointerLeave={() => setHover(false)}
        onFocusCapture={e => { if (e.target.matches(':focus-visible')) setPaused(true); }}
        onTouchStart={e => {
          suppressClick.current = false;
          const touch = e.touches[0];
          swipe.current = count > 1 && e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { swipe.current = null; }}
        onTouchEnd={e => {
          if (!swipe.current) return;
          const touch = e.changedTouches[0];
          const dx = touch.clientX - swipe.current.x;
          const dy = touch.clientY - swipe.current.y;
          swipe.current = null;
          if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
            suppressClick.current = true;
            step(dx < 0 ? 1 : -1);
          }
        }}
        onClickCapture={e => {
          if (suppressClick.current && e.detail) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}>
        {games.map((match, i) => {
          const winners = winningSeats(match);
          return (
            <div key={match.id} className={styles.slide} aria-hidden={i !== index} inert={i !== index}>
              <div className={styles.battle}>
                <Side match={match} seats={duo ? [0, 1] : [0]} won={winners.has(0)} />
                <span className={styles.vs}>VS</span>
                <Side match={match} seats={duo ? [2, 3] : [1]} won={winners.has(duo ? 2 : 1)} />
              </div>
              <p className={styles.field}>{match.map || 'Поле не указано'}</p>
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <div className={styles.controls}>
          <button type="button" aria-label="Предыдущая партия" onClick={() => step(-1)}>‹</button>
          <span aria-live={paused ? 'polite' : 'off'}>{index + 1} из {count}</span>
          <button type="button" aria-label="Следующая партия" onClick={() => step(1)}>›</button>
          <button type="button" aria-label={paused ? 'Включить автосмену' : 'Остановить автосмену'}
            onClick={() => setPaused(!paused)}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M3 1L15 8 3 15Z' : 'M3 2h4v12H3zM10 2h4v12h-4z'}/>
            </svg>
          </button>
        </div>
      )}
    </article>
  );
}

export function LatestMatches({ data }: { data: AppData }) {
  const latest = useMemo(() => latestDayMatches(data.matches), [data.matches]);
  return (
    <section className={styles.poster} aria-label="Последние партии">
      <h2 className={styles.title}><span>Последние <em>партии</em></span></h2>
      <div className={styles.games}>
        {(['1v1', '2v2'] as const).map(mode => {
          const games = latest[mode];
          const label = mode === '2v2' ? '2 на 2' : '1 на 1';
          return games.length
            ? <MatchCarousel key={mode + games.map(g => g.id).join('-')} games={games} label={label} />
            : <p key={mode} className="m-auto text-sm text-parch-400">{label} · Пока нет партий</p>;
        })}
      </div>
    </section>
  );
}
