'use client';

import { useMemo, useState } from 'react';
import snap from '@/lib/duels.json';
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

type Mode = '1v1' | '2v2' | 'ttl';

function leagueProfiles(data: AppData) {
  const images = new Map<string, string>();
  for (const hero of [...data.reference.heroes, ...data.stats.heroProfiles]) {
    if (hero.image) images.set(identityKey(hero.name), hero.image);
  }
  const profiles = snap.heroes.map(name => ({
    name, image: images.get(identityKey(name)), games: 0, opponents: [] as OpponentStat[],
  }));
  function add(a: number, b: number, games: number, wins: number) {
    const {name, image} = profiles[b];
    profiles[a].games += games;
    profiles[a].opponents.push({name, image, games, wins, losses: games-wins, winRate: wins/games});
  }
  for (const [a,b,games,wins] of snap.ttl) {
    if (games <= 0 || a === b) continue;
    add(a,b,games,wins);
    add(b,a,games,games-wins);
  }
  return profiles;
}

export function Nemeses({data}:{data:AppData}) {
  const [mode,setMode] = useState<Mode>('1v1');
  const team = mode === '2v2';
  const league = mode === 'ttl';
  const [query,setQuery] = useState('');
  const [localMin,setLocalMin] = useState(MIN_GAMES_FOR_NEMESIS);
  const [leagueMin,setLeagueMin] = useState(10);
  const min = league ? leagueMin : localMin;
  const setMin = league ? setLeagueMin : setLocalMin;
  const profiles = useMemo(() => league ? leagueProfiles(data) :
    data.stats.heroProfiles.map(hero => ({
      name: hero.name, image: hero.image,
      games: team ? hero.games2v2 : hero.games1v1,
      opponents: team ? hero.opponents2v2 : hero.opponents1v1,
    })), [data,league,team]);
  const cards = useMemo(()=>profiles.flatMap(hero=>{
    if (!identityKey(hero.name).includes(identityKey(query))) return [];
    const list = hero.opponents.filter(o=>o.games>=min && identityKey(hero.name)!==identityKey(o.name));
    if (!list.length) return [];
    return [{hero, games:hero.games, ...highlights(list)}];
  }).sort((a,b)=>b.games-a.games || a.hero.name.localeCompare(b.hero.name,'ru')), [profiles,min,query]);

  return <div className="space-y-4">
    <section className="rounded-2xl border border-ink-600 bg-ink-900/95 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className={'mr-auto text-2xl font-bold '+(league?'text-[#82cbff]':'text-gold-300')}>Немезиды</h2>
        <div role="group" aria-label="Режим и источник" className="grid w-full grid-cols-2 gap-1 rounded-xl border border-ink-600 bg-ink-950 p-1 sm:flex sm:w-auto">
          {(['1v1','2v2'] as const).map(value=><button type="button" key={value}
            aria-pressed={mode===value} onClick={()=>setMode(value)}
            className={'rounded-lg px-4 py-2 text-sm font-bold transition-colors '+(mode===value?'bg-gold-300 text-ink-950':'text-parch-300 hover:bg-ink-700')}>{value==='1v1'?'1 на 1':'2 на 2'}</button>)}
          <button type="button" aria-pressed={league} onClick={()=>setMode('ttl')}
            className={'col-span-2 flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition-colors '+(league?'border-sky-200 bg-[#82cbff] text-ink-950':'border-sky-400/30 bg-sky-400/10 text-[#82cbff] hover:bg-sky-400/20')}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v1q0 5 5 5m9-6h4v1q0 5-5 5m-4 3v5m-4 2h8m-6-2h4"/>
            </svg>
            Tabletop League <span className="rounded bg-black/15 px-1.5 py-0.5 text-xs">1 на 1</span>
          </button>
        </div>
        <input type="search" aria-label="Найти героя" placeholder="Найти героя" value={query}
          onChange={e=>setQuery(e.target.value)}
          className="w-full rounded-lg border border-ink-500 bg-ink-950 px-3 py-2 text-sm sm:w-52"/>
        <select value={min} aria-label="Минимум встреч" onChange={e=>setMin(Number(e.target.value))}
          className="rounded-lg border border-ink-500 bg-ink-950 px-3 py-2 text-sm">
          {(league?[2,3,5,10,20,30,50,100]:[MIN_GAMES_FOR_NEMESIS,3,5,10]).map(n=><option value={n} key={n}>От {n} встреч</option>)}
        </select>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-parch-300">{league && <span className="font-semibold text-[#82cbff]"><a className="hover:underline" href="https://tabletopleague.com" target="_blank" rel="noreferrer">Tabletop League ↗</a> · Срез от {snap.date} · </span>}Счёт и процент побед указаны для героя в заголовке. {team?'Победа или поражение команды учитывается против каждого героя соперника.':'Учитываются только личные встречи в дуэлях.'}</p>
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
              <p className={'mt-1 text-xs '+(league?'text-[#82cbff]':'text-parch-300')}>{league?'Tabletop League · 1 × 1':team?'2 × 2':'1 × 1'} · Партий {games}</p>
            </div>
          </div>
          {difficult && <Rival rival={difficult} kind="difficult"/>}
          {easy && <Rival rival={easy} kind="easy"/>}
          {even && (!easy || !difficult) && <Rival rival={even} kind="even"/>}
        </article>)}
    </div>
  </div>;
}
