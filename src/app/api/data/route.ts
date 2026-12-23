import { NextResponse } from 'next/server';
import { loadAppData } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await loadAppData();
    // Stream UTF-8 bytes so a growing history can exceed the buffered response limit.
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    const chunkSize = 64 * 1024;
    let offset = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(bytes.subarray(offset, offset + chunkSize));
        offset += chunkSize;
        if (offset >= bytes.length) controller.close();
      },
    });
    return new Response(stream, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
