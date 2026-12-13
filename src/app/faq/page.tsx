import type { Metadata } from 'next';
import { FAQ } from '@/components/FAQ';
import { faqStateFromParams } from '@/lib/faq';
import { loadFaqPayload } from '@/lib/faq-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'FAQ — Энциклопедия правил',
  description:
    'Разъяснения по правилам Unmatched: способности героев, взаимодействие карт, спорные трактовки и нестандартные ситуации.',
};

export default async function FaqPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const result = await loadFaqPayload();
  const initial = faqStateFromParams(params);

  return (
    <FAQ
      payload={result.payload}
      state={result.state}
      message={result.message}
      initial={initial}
    />
  );
}
