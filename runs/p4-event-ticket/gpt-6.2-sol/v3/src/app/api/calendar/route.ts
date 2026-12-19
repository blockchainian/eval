import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  const response = await fetchEventCalendar().catch(() => null);

  if (!response?.ok) {
    return new Response('Calendar download is unavailable.', { status: 502 });
  }

  const headers = new Headers();
  for (const name of ['Content-Type', 'Content-Disposition', 'Cache-Control']) {
    const value = response.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  return new Response(response.body, { headers });
}
