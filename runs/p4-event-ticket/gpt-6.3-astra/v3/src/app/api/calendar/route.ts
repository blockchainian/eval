import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const response = await fetchEventCalendar();
    const headers = new Headers({ 'Cache-Control': 'no-store' });

    for (const name of ['Content-Type', 'Content-Disposition']) {
      const value = response.headers.get(name);
      if (value) {
        headers.set(name, value);
      }
    }

    return new Response(response.body, { status: response.status, headers });
  } catch {
    return new Response('Calendar unavailable', { status: 502 });
  }
}
