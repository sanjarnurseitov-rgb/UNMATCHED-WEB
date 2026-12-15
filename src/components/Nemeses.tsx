'use client';

import { useMemo, useState } from 'react';
import { HeroAvatar } from './HeroModal';
import { formatPct } from './ui';
import type { AppData, OpponentStat } from '@/lib/types';
import { MIN_GAMES_FOR_NEMESIS } from '@/lib/stats';
import { identityKey } from '@/lib/normalize';

const roles = {
  difficult: ['Немезида', 'text-crimson-400', 'bg-crimson-400/5 border-crimson-400/20'],
  easy: ['Удобный соперник', 'text-emerald-400', 'bg-emerald-400/5 border-emerald-400/20'],
  even: ['На равных', 'text-gold-300', 'bg-gold-400/5 border-gold-400/20'],
} as const;

function Rival({ rival, kind }: { rival: OpponentStat; kind: keyof typeof roles }) {
  const [label, tone, surface] = roles[kind];
  return (
    <div className={'flex items-center gap-2.5 rounded-xl border px-2.5 py-3 '+surface}>
      <HeroAvatar name={rival.name} image={rival.image} size={38} />
      <div className="min-w-0 flex-1">
        <p className={'text-xs font-semibold '+tone}>{label}</p>
        <p className="text-sm font-semibold text-parch-100 [overflow-wrap:anywhere]">{rival.name}</p>
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className="text-lg font-bold leading-tight">{rival.wins} : {rival.losses}</p>
        <p className={'text-xs font-semibold '+tone}>{formatPct(rival.winRate, 1)}</p>
      </div>
    </div>
  );
}

function highlights(list: OpponentStat[]) {
  const ties = (a:OpponentStat,b:OpponentStat) => b.games-a.games || a.name.localeCompare(b.name,'ru');
  const difficult = list.filter(o=>o.wins<o.losses).sort((a,b)=>a.winRate-b.winRate || ties(a,b))[0];
  const easy = list.filter(o=>o.wins>o.losses).sort((a,b)=>b.winRate-a.winRate || ties(a,b))[0];
  const even = list.filter(o=>o.wins===o.losses).sort(ties)[0];
  return {difficult,easy,even};
}

export function Nemeses({stats}:{stats:AppData['stats']}) {
  const [team,setTeam] = useState(false);
  const [query,setQuery] = useState('');
  const [min,setMin] = useState(MIN_GAMES_FOR_NEMESIS);
  const cards = useMemo(()=>stats.heroProfiles.flatMap(hero=>{
    if (!identityKey(hero.name).includes(identityKey(query))) return [];
    const list = (team ? hero.opponents2v2 : hero.opponents1v1)
      .filter(o=>o.games>=min && identityKey(hero.name)!==identityKey(o.name));
    if (!list.length) return [];
    return [{hero, games:team?hero.games2v2:hero.games1v1, ...highlights(list)}];
  }).sort((a,b)=>b.games-a.games || a.hero.name.localeCompare(b.hero.name,'ru')), [stats,team,min,query]);

  return <div className="space-y-4">
    <section className="rounded-2xl border border-ink-600 bg-ink-900/95 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-2xl font-bold text-gold-300">Немезиды</h2>
        <div className="flex rounded-xl border border-ink-600 bg-ink-950 p-1">
          {['1 на 1','2 на 2'].map((label,i)=><button type="button" key={label}
            aria-pressed={team===Boolean(i)} onClick={()=>setTeam(Boolean(i))}
            className={'rounded-lg px-4 py-2 text-sm font-bold '+(team===Boolean(i)?'bg-gold-300 text-ink-950':'text-parch-300 hover:bg-ink-700')}>{label}</button>)}
        </div>
        <input type="search" aria-label="Найти героя" placeholder="Найти героя" value={query}
          onChange={e=>setQuery(e.target.value)}
          className="w-full rounded-lg border border-ink-500 bg-ink-950 px-3 py-2 text-sm sm:w-52"/>
        <select value={min} aria-label="Минимум встреч" onChange={e=>setMin(Number(e.target.value))}
          className="rounded-lg border border-ink-500 bg-ink-950 px-3 py-2 text-sm">
          {[MIN_GAMES_FOR_NEMESIS,3,5,10].map(n=><option value={n} key={n}>От {n} встреч</option>)}
        </select>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-parch-300">Счёт и процент побед указаны для героя в заголовке. {team?'Победа или поражение команды учитывается против каждого героя соперника.':'Учитываются только личные встречи в дуэлях.'}</p>
      <p className="mt-1 text-xs leading-relaxed text-parch-400">Красным выделен соперник с самым низким процентом побед героя, зелёным — с самым высоким. При одинаковом проценте выбираем пару с большим числом встреч.</p>
    </section>
    {!cards.length && <p className="rounded-xl bg-ink-900 p-5 text-parch-300">Нет подходящих пар. Проверьте имя героя или уменьшите минимум встреч.</p>}
    <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {cards.map(({hero,games,difficult,easy,even})=>
        <article key={hero.name} className="space-y-2.5 rounded-2xl border border-ink-600 bg-ink-900/95 p-3 shadow-lg">
          <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-ink-700 to-ink-900 p-2.5">
            <HeroAvatar name={hero.name} image={hero.image} size={48} />
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-tight text-parch-100 [overflow-wrap:anywhere]">{hero.name}</h3>
              <p className="mt-1 text-xs text-parch-300">{team?'2 × 2':'1 × 1'} · Партий {games}</p>
            </div>
          </div>
          {difficult && <Rival rival={difficult} kind="difficult"/>}
          {easy && <Rival rival={easy} kind="easy"/>}
          {even && (!easy || !difficult) && <Rival rival={even} kind="even"/>}
        </article>)}
    </div>
  </div>;
}
