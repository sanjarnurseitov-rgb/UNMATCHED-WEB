'use client';

import { useId, useState } from 'react';
import type { DashboardStats } from '@/lib/types';
import styles from './MatchesTimeline.module.css';

const ranges = [[6, '6 мес.'], [12, '12 мес.'], [0, 'Всё время']] as const;
const modes = [
  { key: 'matches1v1', label: '1 на 1', color: '#58b5ff' },
  { key: 'matches2v2', label: '2 на 2', color: '#ffc459' },
] as const;

export function MatchesTimeline({ data }: { data: DashboardStats['timeline'] }) {
  const id = useId().replace(/:/g, '');
  const [period, setPeriod] = useState(12);
  const [selected, setSelected] = useState<string>();
  if (!data.length) return null;
  const rows = data.slice(-period);
  const last = rows.length - 1;
  const index = rows.findIndex(r => r.month === selected);
  const active = index < 0 ? last : index;
  const current = rows[active];
  const ticks = (count: number) => new Set(Array.from({length: count}, (_,i) => Math.round(i * last / (count - 1))));
  const desktop = ticks(Math.min(12, Math.max(2, rows.length)));
  const mobile = ticks(4);
  const peak = rows.reduce((best, row) => row.matches >= best.matches ? row : best);
  const max = Math.max(...rows.map(r => Math.max(r.matches1v1, r.matches2v2)));
  const step = [1, 2, 5, 10, 15, 20, 25, 50, 100].find(n => n * 4 >= max) ?? Math.ceil(max / 4);
  const x = (i: number) => last ? 100 * i / last : 50;
  const y = (v: number) => 100 - 25 * v / step;

  return (
    <section className={styles.panel} aria-label="Активность по месяцам">
      <div className={styles.head}>
        <h2 className="panel-title">Активность по месяцам</h2>
        <div className={styles.periods} role="group" aria-label="Период графика">
          {ranges.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value}
              onClick={() => { setPeriod(value); setSelected(undefined); }}>{label}</button>
          ))}
        </div>
      </div>
      <div className={styles.info}>
        <div className={styles.numbers}>
          <span>{current.month}<b>{current.matches} <small>всего</small></b></span>
          {modes.map(m => (
            <span key={m.key}><i style={{ background: m.color }} />{m.label}
              <b style={{ color: m.color }}>{current[m.key]}</b>
            </span>
          ))}
        </div>
        <button type="button" className={styles.peak} onClick={() => setSelected(peak.month)}
          title="Показать самый активный месяц периода">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 18l7-8 5 4 8-10m-8 0h8v8"/>
          </svg>
          Пик · {peak.month} <strong>{peak.matches}</strong>
        </button>
      </div>
      <div className={styles.plot}>
        {[0,1,2,3,4].map(tick => (
          <div className={styles.grid} key={tick} style={{ bottom: tick * 25 + '%' }}>
            <span>{tick * step}</span>
          </div>
        ))}
        <div className={styles.marker} style={{ left: x(active) + '%' }} />
        <svg className={styles.lines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {modes.map(({key, color}) => {
            const gradient = id + key;
            // Horizontal tangents keep the curves within the actual monthly range.
            const path = rows.map((r,i) => {
              if (!i) return 'M' + x(i) + ' ' + y(r[key]);
              const middle = (x(i-1) + x(i)) / 2;
              return ['C', middle, y(rows[i-1][key]), middle, y(r[key]), x(i), y(r[key])].join(' ');
            }).join(' ');
            return (
              <g key={key}>
                <defs>
                  <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor={color} stopOpacity=".38" />
                    <stop offset="1" stopColor={color} stopOpacity=".015" />
                  </linearGradient>
                </defs>
                <path d={path + ' L' + x(last) + ' 100 L' + x(0) + ' 100 Z'} fill={'url(#' + gradient + ')'} />
                <path d={path} fill="none" stroke={color} strokeWidth="2.6" vectorEffect="non-scaling-stroke"/>
              </g>
            );
          })}
        </svg>
        {rows.map((r,i) => (
          <div key={r.month} className={styles.column} style={{ left: x(i) + '%' }} data-active={i === active}>
            {modes.map(m => <i key={m.key} style={{ top:y(r[m.key]) + '%', color:m.color }} />)}
            {(desktop.has(i) || mobile.has(i)) &&
              <span data-desktop={desktop.has(i)} data-mobile={mobile.has(i)}>
                {r.month.split(' ')[0]}<br/>{r.month.slice(-4)}
              </span>}
          </div>
        ))}
        <input type="range" min="0" max={last} value={active} disabled={!last}
          aria-label="Месяц активности"
          aria-valuetext={current.month + ', всего ' + current.matches + ', один на один ' + current.matches1v1 + ', два на два ' + current.matches2v2}
          onChange={e => setSelected(rows[Number(e.target.value)].month)}
          onPointerMove={e => {
            if (e.pointerType !== 'mouse' || !last) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            const fraction = (e.clientX - bounds.left - 8) / (bounds.width - 16);
            setSelected(rows[Math.round(Math.min(1, Math.max(0, fraction)) * last)].month);
          }} />
      </div>
    </section>
  );
}
