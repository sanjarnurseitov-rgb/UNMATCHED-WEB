import { useState } from 'react';
import { playerAwards } from '@/lib/player-awards';
import type { DetailedRecord } from '@/lib/types';
import styles from './PlayerAwards.module.css';

type Award = ReturnType<typeof playerAwards>[number];
const glyphs: Record<string, string> = {
  crown: 'M2 6l6 5 4-8 4 8 6-5-3 12H5zM6 21h12',
  cup: 'M6 3h12v5c0 11-12 11-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10',
  balance: 'M12 3v18M5 6h14M8 21h8M5 6l-4 8q4 4 8 0zM19 6l-4 8q4 4 8 0z',
  masks: 'M2 4l10 2 10-2-1 10-6 2-3-4-3 4-6-2zM6 9l2 1m10-1-2 1M9 20h6',
  star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
  blade: 'M8 16L19 3h3v4L9 17M4 13l8 8M3 22l5-5',
  shield: 'M12 2L3 6v4q0 7 9 12 9-5 9-12V6zM8 12l3 3 5-6',
  target: 'M21 12a9 9 0 1 1-9-9m4 9a4 4 0 1 1-4-4m0 4L22 2m-5 1v4h4',
  map: 'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15',
  cards: 'M10 4h11v16H10zM6 6L2 8l4 12m9-11 2 3-2 3-2-3z',
  flag: 'M5 22V3q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
  bolt: 'M14 2L4 14h7l-1 8 10-12h-7z',
};

function Medal({ award }: { award: Award }) {
  return (
    <svg viewBox="0 0 40 44" aria-hidden="true" style={{color: award.earned ? award.color : '#8490ab'}}>
      <path d="M20 1L38 9V30L20 43 2 30V9Z" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 28L20 38 35 28V30L20 41 5 30Z" fill="currentColor" opacity=".65"/>
      <path transform="translate(8 7)" d={glyphs[award.id]} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
  );
}

export function PlayerBadges({ player }: { player: DetailedRecord }) {
  return (
    <span className={styles.badges}>
      {playerAwards(player).filter(a => a.earned).slice(0, 3).map(a =>
        <span key={a.id} title={a.name + ' — ' + a.goal} aria-label={a.name}><Medal award={a}/></span>
      )}
    </span>
  );
}

export function PlayerAwards({ player }: { player: DetailedRecord }) {
  const awards = playerAwards(player);
  const [selected, setSelected] = useState('');
  const active = awards.find(a => a.id === selected) ?? awards.find(a => a.earned) ?? awards[0];
  const earned = awards.filter(a => a.earned).length;
  return (
    <section className={styles.collection} aria-label="Достижения игрока">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-gold-300">Достижения</h4>
        <span className="text-xs text-parch-300">Получено {earned} из {awards.length}</span>
      </div>
      <div className={styles.shelf}>
        {awards.map(a => (
          <button type="button" key={a.id} data-earned={a.earned} aria-pressed={active === a}
            aria-label={a.name + '. ' + a.goal + '. ' + (a.earned ? 'Получено' : a.value + ' из ' + a.target)}
            onMouseEnter={() => setSelected(a.id)} onFocus={() => setSelected(a.id)} onClick={() => setSelected(a.id)}>
            <Medal award={a}/>
            <span>{a.name}</span>
          </button>
        ))}
      </div>
      <div className={styles.detail} aria-live="polite">
        <strong>{active.name}</strong> · {active.goal}
        <div className="mt-1 flex items-center gap-3">
          <progress max={active.target} value={Math.min(active.value,active.target)} aria-label={active.name} />
          <span>{active.earned ? '✓ Получено' : active.value + ' / ' + active.target}</span>
        </div>
      </div>
    </section>
  );
}
