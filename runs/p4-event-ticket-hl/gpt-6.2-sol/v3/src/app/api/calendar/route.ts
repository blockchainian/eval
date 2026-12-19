import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const upstream = await fetchEventCalendar();
    if (!upstream.ok) {
      return new Response('Calendar unavailable.', { status: upstream.status });
    }

    const headers = new Headers({ 'Cache-Control': 'no-store' });
    for (const name of ['Content-Type', 'Content-Disposition']) {
      const value = upstream.headers.get(name);
      if (value) {
        headers.set(name, value);
      }
    }
    return new Response(upstream.body, { headers });
  } catch {
    return new Response('Calendar unavailable.', { status: 502 });
  }
}
