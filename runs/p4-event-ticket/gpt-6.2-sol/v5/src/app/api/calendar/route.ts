import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendar = await fetchEventCalendar();
    if (!calendar.ok) {
      return new Response('Calendar download unavailable.', { status: calendar.status });
    }

    const headers = new Headers({ 'Cache-Control': 'no-store' });
    for (const header of ['Content-Type', 'Content-Disposition']) {
      const upstreamHeader = calendar.headers.get(header);
      if (upstreamHeader !== null) {
        headers.set(header, upstreamHeader);
      }
    }

    return new Response(calendar.body, { headers });
  } catch {
    return new Response('Calendar download unavailable.', { status: 502 });
  }
}
