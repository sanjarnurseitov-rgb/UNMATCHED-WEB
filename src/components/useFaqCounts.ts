'use client';

/**
 * Number of FAQ clarifications per hero.
 *
 * The counts are fetched once per browser session and then reused, so
 * opening several hero profiles does not produce a request each time. If the
 * FAQ cannot be loaded the hero profile simply works without the counter.
 */
import { useEffect, useState } from 'react';

let pending: Promise<Map<string, number>> | null = null;

function loadFaqCounts(): Promise<Map<string, number>> {
  if (!pending) {
    pending = fetch('/api/faq')
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { heroes?: Array<{ key: string; entries: number }> } | null) => {
        const counts = new Map<string, number>();
        for (const hero of payload?.heroes ?? []) {
          if (hero.entries > 0) counts.set(hero.key, hero.entries);
        }
        return counts;
      })
      .catch(() => new Map<string, number>());
  }
  return pending;
}

export function useFaqCounts(): Map<string, number> {
  const [counts, setCounts] = useState<Map<string, number>>(() => new Map());

  useEffect(() => {
    let alive = true;
    loadFaqCounts().then((loaded) => {
      if (alive) setCounts(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  return counts;
}
