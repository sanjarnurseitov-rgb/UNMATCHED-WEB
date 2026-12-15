import { AppProviders } from '@/components/AppProviders';
import { Matchups } from '@/components/Matchups';
import { loadAppData } from '@/lib/data';
import { identityKey, isHomebrew } from '@/lib/normalize';
import { computeStats } from '@/lib/stats';

export const dynamic = 'force-dynamic';

export default async function MatchupsPage() {
  const source = await loadAppData();
  const fanNames = new Set(
    [...source.reference.heroes, ...source.stats.heroProfiles]
      .filter(hero => hero.homebrew)
      .map(hero => identityKey(hero.name)),
  );
  const official = (name: string) => !isHomebrew(name) && !fanNames.has(identityKey(name));

  // Keep complete official matches only, including all four seats in team games.
  const matches = source.matches.filter(match => match.heroes.every(official));
  const reference = {
    ...source.reference,
    heroes: source.reference.heroes.filter(hero => official(hero.name)),
  };
  const data = {
    ...source,
    reference,
    matches,
    stats: computeStats(matches, reference, { rejectedRows: source.stats.rejectedRows }),
  };
  return (
    <AppProviders data={data}>
      <Matchups data={data} />
    </AppProviders>
  );
}
