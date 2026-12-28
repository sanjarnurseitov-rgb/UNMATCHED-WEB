import { useMemo } from 'react';
import { isPlaceholder, mapKey } from '@/lib/normalize';
import { latestByMode, winningSeats } from '@/lib/results';
import type { AppData, Match } from '@/lib/types';
import { HeroAvatar } from './hero-context';
import { PlayerLink } from './player-context';
import { MapArt, formatDate } from './ui';
import styles from './LatestMatches.module.css';

function Side({ match, seats, won }: { match: Match; seats: number[]; won: boolean }) {
  return (
    <div className={styles.side} data-won={won}>
      <div className={styles.result}>{won ? '★ Победа' : 'Поражение'}</div>
      <div className={styles.lineup}>
        {seats.map((seat) => {
          const hero = match.heroes[seat];
          const player = match.players[seat];
          return (
            <div className="min-w-0" key={seat}>
              <HeroAvatar name={hero} size={140} className={styles.portrait} rounded="rounded-xl" />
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
    <section className="panel p-3 sm:p-5" aria-label="Последние партии">
      <h2 className="panel-title mb-3">Последние партии</h2>
      <div className={styles.games}>
        {(['1v1', '2v2'] as const).map((mode) => {
          const match = latest[mode];
          const duo = mode === '2v2';
          const label = duo ? '2 на 2' : '1 на 1';
          if (!match) return <p key={mode} className="m-auto text-sm text-parch-400">{label} · Пока нет партий</p>;
          const winners = winningSeats(match);
          const field = match.map;
          const image = field && data.reference.maps.find(m => mapKey(m.name) === mapKey(field))?.image;
          return (
            <article key={match.id} className={styles.game}>
              {field && <MapArt name={field} image={image} position="absolute" className="inset-0 opacity-20" />}
              <div className="relative flex items-center justify-between gap-2">
                <h3 className="font-bold text-gold-300">{label}</h3>
                <span className="text-xs tabular-nums text-parch-300">
                  {match.timestamp ? formatDate(match.timestamp) : 'Дата не указана'}
                </span>
              </div>
              <div className={styles.battle}>
                <Side match={match} seats={duo ? [0, 1] : [0]} won={winners.has(0)} />
                <span className={styles.vs}>VS</span>
                <Side match={match} seats={duo ? [2, 3] : [1]} won={winners.has(duo ? 2 : 1)} />
              </div>
              <p className="relative mt-auto border-t border-white/10 pt-2 text-center text-xs text-parch-300">
                {field || 'Поле не указано'}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
