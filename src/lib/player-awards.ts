import type { DetailedRecord, PairSynergy } from './types';

export function playerAwards(p: DetailedRecord) {
  const award = (id: string, name: string, goal: string, value: number, target: number, color: string) =>
    ({ id, name, goal, value, target, color, earned: value >= target });
  const gold = '#ffd069', blue = '#6dc4ff', violet = '#b99aff', mint = '#69dfbd';
  // The first three unlocked emblems are featured next to the name.
  return [
    award('crown', 'Легенда', 'Сыграть 500 партий', p.games, 500, gold),
    award('cup', 'Триумфатор', 'Одержать 100 побед', p.wins, 100, gold),
    award('balance', 'Два фронта', 'Одержать по 20 побед в каждом режиме. Прогресс по меньшему результату', Math.min(p.wins1v1, p.wins2v2), 20, violet),
    award('masks', 'Кукловод', 'Сыграть 5 партий с двойным контролем', p.dualGames, 5, violet),
    award('star', 'Ветеран', 'Сыграть 100 партий', p.games, 100, gold),
    award('blade', 'Дуэлянт', 'Победить 10 раз в режиме 1 на 1', p.wins1v1, 10, blue),
    award('shield', 'Опора команды', 'Победить 10 раз в режиме 2 на 2', p.wins2v2, 10, violet),
    award('target', 'Коронный герой', 'Сыграть 10 партий за одного героя', p.topHeroes[0]?.games ?? 0, 10, mint),
    award('map', 'Следопыт', 'Сыграть на 5 разных полях', p.topMaps.length, 5, mint),
    award('cards', 'Перевоплощение', 'Сыграть за 5 разных героев', p.topHeroes.length, 5, blue),
    award('flag', 'Первая победа', 'Выиграть первую партию в любом режиме', p.wins, 1, gold),
    award('bolt', 'Дебют', 'Сыграть первую партию', p.games, 1, blue),
  ];
}

export const pairThresholds = [3, 6, 10, 'max'] as const;
export type PairThreshold = typeof pairThresholds[number];

export function leadingPair(pairs: PairSynergy[], threshold: PairThreshold) {
  let best: PairSynergy | null = null;
  for (const pair of pairs) {
    if (threshold !== 'max' && pair.games < threshold) continue;
    const ahead = !best || (threshold === 'max'
      ? pair.games - best.games || pair.winRate - best.winRate
      : pair.winRate - best.winRate || pair.games - best.games) > 0;
    if (ahead) best = pair;
  }
  return best;
}
