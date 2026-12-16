'use client';

import { useMemo, useState } from 'react';
import { Avatar } from './ui';
import type { AppData } from '@/lib/types';
import { identityKey as key } from '@/lib/normalize';
import snap from '@/lib/duels.json';

const sources = [
  ['local', 'Наши партии', ''],
  ['ttl', 'Tabletop League', 'https://tabletopleague.com'],
  ['maker', 'Unmatched Maker', 'https://unmatched.cards/results'],
  ['club', 'The Unmatched Club · UnmatchedRU', 'https://www.the-unmatched.club/tools/matchups?s=unmatchedru'],
] as const;
type Source = typeof sources[number][0];
const accents: Record<Source,string> = {
  local: '#ffda78',
  ttl: '#82cbff',
  maker: '#c9a5ff',
  club: '#65e7d5',
};
// Cool colours stay on the left, warm colours on the right.
const duelColors: Record<Source, [string, string]> = {
  local: ['#68c7ff', '#ffcf65'],
  ttl: ['#62e5cd', '#ff917e'],
  maker: ['#b89cff', '#ffbd72'],
  club: ['#7aabff', '#ff91bc'],
};
type Row = { name: string; games: number; pct: number; wins: number };
const groups = [
  ['Благоприятные', 'выше 55%', 'text-emerald-400'],
  ['Равные', '45–55%', 'text-gold-300'],
  ['Сложные', 'ниже 45%', 'text-crimson-400'],
];
const bucket = (p: number) => p > 55 ? 0 : p < 45 ? 2 : 1;
const percent = (p: number) => p.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%';
const variants = snap.heroes.slice(78);
const parents = ['Баффи','Йеннифер и Трисс'];
const parent = (s:string) => variants.includes(s) ? parents[variants.indexOf(s)<2 ? 0 : 1] : s;
const date = (s:string) => new Date(s).toLocaleDateString('ru-RU',{timeZone:'Asia/Qyzylorda'});
const field = 'w-full min-w-0 rounded-lg border border-ink-500 bg-ink-900 p-2.5 text-sm text-parch-100 focus:border-gold-400';
const box = 'rounded-2xl border border-ink-600 bg-ink-900/90 p-4 sm:p-5';

export function top(rows: Row[], group:number, min:number) {
  const score = (p:number) => group===1 ? Math.abs(p-50) : group===0 ? -p : p;
  return rows.filter(r=>r.games>=min && bucket(r.pct)===group)
    .sort((x,y)=>y.games-x.games || score(x.pct)-score(y.pct) || x.name.localeCompare(y.name,'ru')).slice(0,3);
}

// TTL stores exact wins. Website tables provide rounded percentages only.
export function opponents(id: Source, hero:string, split:boolean, data:AppData):Row[] {
  const rows: Row[] = [];
  const add = (a:string,b:string,n:number,value:number,exact:boolean) => {
    const reverse = key(b)===key(hero);
    if ((!reverse && key(a)!==key(hero)) || key(a)===key(b) || !n) return;
    const name = reverse ? a : b;
    if (exact) {
      const wins = reverse ? n-value : value;
      rows.push({name,games:n,wins,pct:wins*100/n});
    } else {
      // Round once in source order so swapping the heroes always flips the score.
      const estimated = Math.round(n * value / 100);
      rows.push({name,games:n,wins:reverse ? n-estimated : estimated,pct:reverse ? 100-value : value});
    }
  };
  if (id==='local') {
    for (const m of data.stats.matchups) add(m.heroA,m.heroB,m.games,m.winsA,true);
    return rows;
  }
  const input = id==='ttl' && split ? snap.variants : snap[id];
  const combined = new Map<string,{games:number; weighted:number; wins:number}>();
  for (const [a,b,n,v] of input) {
    let x=snap.heroes[a], y=snap.heroes[b];
    if (id==='maker' && !split) {
      x=parent(x); y=parent(y);
      if (x===y || (x!==hero && y!==hero)) continue;
      const other=x===hero ? y : x;
      const sum=combined.get(other) ?? {games:0,weighted:0,wins:0};
      sum.games+=n;
      const estimated = Math.round(n*v/100);
      sum.wins+=x===hero ? estimated : n-estimated;
      sum.weighted+=n*(x===hero ? v : 100-v);
      combined.set(other,sum);
    } else add(x,y,n,v,id==='ttl');
  }
  combined.forEach(({games,weighted,wins},name)=>rows.push({name,games,wins,pct:weighted/games}));
  return rows;
}

function Overall({ rows, id, hero, portrait }: {
  rows: Row[]; id: Source; hero: string; portrait: React.ReactNode;
}) {
  const rounded = id === 'maker' || id === 'club';
  const games = rows.reduce((sum, row) => sum + row.games, 0);
  if (!games) return null;
  // Weight published rates before rounding to avoid accumulating per-pair rounding errors.
  const total = rows.reduce((sum, row) =>
    sum + (rounded ? row.games * row.pct : row.wins * 100), 0);
  const wins = Math.round(total / 100);
  const rate = total / games;
  const prefix = rounded ? '≈ ' : '';
  const count = new Set(rows.map(row => key(row.name))).size;
  const metrics = [
    ['Соперников', count.toString(), undefined],
    ['Партий', games.toLocaleString('ru-RU'), undefined],
    ['Побед', prefix + wins.toLocaleString('ru-RU'), '#62dfab'],
    ['Поражений', prefix + (games - wins).toLocaleString('ru-RU'), '#ff828c'],
    ['Винрейт', prefix + percent(rate), accents[id]],
  ] as const;
  return (
    <div role="group" aria-label="Все соперники" className="mb-4 flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-3 lg:flex-row lg:items-center lg:justify-between sm:px-4">
      <div className="flex min-w-0 items-center gap-3">
        {portrait}
        <div className="min-w-0">
          <div className="font-semibold leading-tight text-parch-100">{hero}</div>
          <div className="mt-1 text-xs text-parch-400">Все соперники · 1 на 1</div>
        </div>
      </div>
      <dl className="grid shrink-0 grid-cols-6 gap-y-3 text-center text-xs text-parch-300 tabular-nums sm:grid-cols-5 lg:w-[65%] lg:max-w-3xl">
        {metrics.map(([name, value, color], index) => (
          <div key={name} className={'border-ink-600 sm:col-span-1 ' +
            (index < 2 ? 'col-span-3 ' : 'col-span-2 ') +
            (index === 0 ? '' : index === 2 ? 'sm:border-l' : 'border-l')}>
            <dt>{name}</dt>
            <dd className="mt-1 whitespace-nowrap text-base font-bold text-parch-100 sm:text-xl" style={{color}}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Duels({data}:{data:AppData}) {
  const [a,A]=useState('Король Артур');
  const [b,B]=useState('');
  const [min,setMin]=useState(1);
  const [filter,setFilter]=useState('all');
  const [split,setSplit]=useState(false);
  const {names,images,period}=useMemo(()=>{
    const images=new Map<string,string|null|undefined>();
    const labels=new Map<string,string>();
    for (const h of [...data.reference.heroes,...data.stats.heroProfiles]) {
      labels.set(key(h.name),h.name);
      if(h.image) images.set(key(h.name),h.image);
    }
    for(const n of snap.heroes) labels.set(key(n),n);
    const times=data.matches.filter(m=>m.valid && m.mode==='1v1' && m.timestamp).map(m=>m.timestamp!).sort();
    return {images,names:Array.from(labels.values()).sort((x,y)=>x.localeCompare(y,'ru')),
      period:times.length ? date(times[0])+' – '+date(times[times.length-1]) : 'Все доступные партии'};
  },[data]);
  const sets=useMemo(()=>sources.map(([id,title,url])=>({id,title,url,rows:opponents(id,a,split,data)})),[data,a,split]);
  const avatar=(n:string)=><Avatar key={n} name={n} image={images.get(key(parent(n)))} size={36}/>;
  const selector=(first:boolean)=>{
    const current=first?a:b;
    return <label className="min-w-0 flex-1 text-xs text-parch-400">{first?'Ваш герой':'Соперник'}
      <span className="mt-1.5 flex items-center gap-2">{current && avatar(current)}
      <select className={field} value={current} onChange={e=>{
        const v=e.target.value;
        if(first){A(v);if(v===b)B('')}else B(v);
      }}>
        {!first && <option value="">Все соперники</option>}
        {names.filter(n=>(first || n!==a) && !(split?parents:variants).includes(n)).map(n=><option key={n}>{n}</option>)}
      </select></span></label>;
  };
  return <div className="space-y-4">
    <section className={box}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {selector(true)}
        {b && <button className="self-center rounded-lg border border-ink-500 px-3 py-2 text-gold-300 sm:self-end" aria-label="Поменять героев местами" onClick={()=>{A(b);B(a)}}>⇄</button>}
        {selector(false)}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        {b ? <button className="text-gold-300" onClick={()=>B('')}>← Все соперники</button> : <>
          <select aria-label="Источник" className={field+' sm:max-w-xs'} value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">Все источники</option>
            {sources.map(([id,t])=><option key={id} value={id}>{t}</option>)}
          </select>
          <select aria-label="Минимум партий" className={field+' sm:max-w-44'} value={min} onChange={e=>setMin(+e.target.value)}>
            {[1,3,5,10,20,50].map(n=><option key={n} value={n}>{n===1?'Любое число игр':'От '+n+' игр'}</option>)}
          </select></>}
        <label className="flex items-center gap-2 text-parch-300"><input type="checkbox" checked={split} onChange={()=>{
          const change=(s:string)=>split?parent(s):s===parents[0]?variants[0]:s===parents[1]?variants[2]:s;
          const x=change(a),y=change(b);A(x);B(x===y?'':y);setSplit(!split);
        }}/>Разделить варианты Баффи, Йеннифер и Трисс</label>
      </div>
      <p className="mt-3 text-xs leading-5 text-parch-400">{b?'Победы слева относятся к первому герою.':'Общий винрейт учитывает все партии героя в источнике. Фильтр по числу игр влияет только на тройки соперников. Сначала пары с большим числом игр. Нажмите на соперника для сравнения.'} Внешние срезы охватывают все доступные партии на момент сбора. Начальные даты неизвестны. В Unmatched Maker и UnmatchedRU знак ≈ означает расчёт по округлённым процентам. Общий счёт округляем после суммирования всех пар.</p>
    </section>
    {sets.filter(s=>b || filter==='all' || filter===s.id).map(({id,title,url,rows})=>{
      const r=rows.find(x=>key(x.name)===key(b));
      const rounded=id!=='ttl' && id!=='local';
      const score=(x:Row)=>(rounded?'≈ ':'')+x.wins+' : '+(x.games-x.wins);
      const label=(x:Row)=>(rounded?'≈ ':'')+percent(x.pct);
      const colors = duelColors[id];
      const fighter = (name:string, side:0|1) => (
        <div className={'flex min-w-0 items-center gap-2 sm:gap-3 '+(side?'flex-row-reverse text-right':'')}>
          <div className="shrink-0 rounded-xl border-2 p-0.5" style={{borderColor:colors[side]}}>
            <Avatar key={name} name={name} image={images.get(key(parent(name)))} size={40}/>
          </div>
          <div className="min-w-0">
            <div className="text-sm leading-tight font-semibold text-parch-100 sm:text-base [overflow-wrap:anywhere]">{name}</div>
            {r && <div className="mt-0.5 text-lg leading-tight font-bold tabular-nums sm:text-2xl" style={{color:colors[side]}}>
              {side ? (rounded?'≈ ':'')+percent(100-r.pct) : label(r)}
            </div>}
          </div>
        </div>
      );
      return <section key={id} className={box} style={b?{borderColor:accents[id]+'59'}:undefined}>
        <header
          className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 rounded-lg border-l-4 px-3 py-3 sm:px-4"
          style={{
            color: accents[id],
            borderLeftColor: accents[id],
            background: `linear-gradient(100deg, ${accents[id]}1c, ${accents[id]}04 80%)`,
          }}
        >
          <h2 className="min-w-0 text-[21px] leading-tight font-bold tracking-tight sm:text-[28px]">
            {url ? (
              <a className="hover:underline underline-offset-4 focus-visible:outline-2" href={url} target="_blank" rel="noreferrer">
                {id==='club' ? 'The Unmatched Club' : title}<span aria-hidden="true" className="text-[0.75em]">&nbsp;↗</span>
                {id==='club' && <span className="mt-1 block text-sm font-semibold tracking-normal sm:mt-0 sm:ml-3 sm:inline-block">UnmatchedRU</span>}
              </a>
            ) : title}
          </h2>
          <span className="text-xs text-parch-300">{id==='local'?period+' · '+(data.meta.source==='snapshot'?'архив сайта':'Google Таблицы'):'Срез от '+snap.date}</span>
        </header>
        {!b && <Overall rows={rows} id={id} hero={a} portrait={avatar(a)}/>}
        {b ? <div>
          <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
            {fighter(a,0)}
            <div className="hidden text-center sm:block">
              {r && <div className="text-xl font-bold tabular-nums text-parch-100">
                <span className="sr-only">Счёт </span>{score(r)}
              </div>}
              {r && <div className="text-sm text-parch-300">Партий {r.games}{r.games<3 && <span className="text-gold-300"> · Мало данных</span>}</div>}
            </div>
            {fighter(b,1)}
          </div>
          {r ? <>
            <div aria-hidden="true" className="relative mt-3 flex h-3 overflow-hidden rounded-full bg-ink-950">
              <div style={{width:r.pct+'%', backgroundColor:colors[0]}}/>
              <div className="flex-1" style={{backgroundColor:colors[1]}}/>
              {r.pct>0 && r.pct<100 && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-950" style={{left:r.pct+'%'}}/>}
            </div>
            <div className="mt-2 text-center text-xs text-parch-300 sm:hidden">
              Партий {r.games} · Счёт {score(r)}{r.games<3 && ' · Мало данных'}
            </div>
          </> : <p className="mt-3 text-center text-sm text-parch-400">В этом источнике нет данных по паре.</p>}
        </div>
        : !rows.some(x=>x.games>=min)?<p className="text-sm text-parch-400">{rows.length?'Нет пар с таким числом игр.':'Нет данных по выбранному герою.'}</p>:
          <div className="grid gap-3 lg:grid-cols-3">{groups.map(([name,range,color],i)=>{
            const list=top(rows,i,min);
            return <div key={name} className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
              <div className={'mb-2 flex items-baseline justify-between gap-1 font-semibold '+color}>{name}<span className="text-xs font-normal">{range}</span></div>
              {list.length===0 && <p className="py-3 text-xs text-parch-500">Нет подходящих пар</p>}
              {list.map(x=><button key={x.name} onClick={()=>{B(x.name);window.scrollTo({top:0})}} className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm hover:bg-ink-700">
                {avatar(x.name)}<span className="flex-1">{x.name}<small className="block text-parch-400">Игр {x.games} · Счёт {score(x)}{x.games<3 && ' · Мало данных'}</small></span>
                <strong className={color}>{label(x)}</strong></button>)}
            </div>})}</div>}
      </section>})}
    <p className="text-xs leading-5 text-parch-400"><a href="https://tabletopleague.com" className="underline">Data: Tabletop League (tabletopleague.com)</a> · Источники показаны отдельно. В The Unmatched Club выбран UnmatchedRU. В Unmatched Maker общие показатели вариантов взвешены по числу игр.</p>
  </div>;
}
