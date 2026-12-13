import { NextResponse } from 'next/server';
import { loadFaqPayload } from '@/lib/faq-data';

export const dynamic = 'force-dynamic';

/**
 * The published FAQ as JSON.
 *
 * Only entries marked «Подтверждено» or «Спорно» are included — drafts and
 * archived rows never leave the server.
 */
export async function GET() {
  const result = await loadFaqPayload();

  if (!result.payload) {
    return NextResponse.json(
      { error: result.message ?? 'Не удалось загрузить разъяснения из таблицы.' },
      { status: 503 },
    );
  }

  return NextResponse.json(result.payload);
}
