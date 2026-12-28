import { useMemo } from 'react';
import { isPlaceholder } from '@/lib/normalize';
import { latestByMode, winningSeats } from '@/lib/results';
import type { AppData, Match } from '@/lib/types';
import { HeroAvatar } from './hero-context';
import { PlayerLink } from './player-context';
import { formatDate } from './ui';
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

export function LatestMatches({ data }: { data: AppData }) {
  const latest = useMemo(() => latestByMode(data.matches), [data.matches]);
  return (
    <section className={styles.poster} aria-label="Последние партии">
      <h2 className={styles.title}><span>Последние <em>партии</em></span></h2>
      <div className={styles.games}>
        {(['1v1', '2v2'] as const).map((mode) => {
          const match = latest[mode];
          const duo = mode === '2v2';
          const label = duo ? '2 на 2' : '1 на 1';
          if (!match) return <p key={mode} className="m-auto text-sm text-parch-400">{label} · Пока нет партий</p>;
          const winners = winningSeats(match);
          const field = match.map;
          return (
            <article key={match.id} className={styles.game} data-mode={mode}>
              <div className={styles.burst} aria-hidden="true" />
              <div className="relative flex items-center justify-between gap-2">
                <h3 className={styles.mode}>{label}</h3>
                <span className={styles.date}>
                  {match.timestamp ? formatDate(match.timestamp) : 'Дата не указана'}
                </span>
              </div>
              <div className={styles.battle}>
                <Side match={match} seats={duo ? [0, 1] : [0]} won={winners.has(0)} />
                <span className={styles.vs}>VS</span>
                <Side match={match} seats={duo ? [2, 3] : [1]} won={winners.has(duo ? 2 : 1)} />
              </div>
              <p className={styles.field}>
                {field || 'Поле не указано'}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
