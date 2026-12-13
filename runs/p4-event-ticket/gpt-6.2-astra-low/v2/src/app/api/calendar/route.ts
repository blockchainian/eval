import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const url = new URL(
    `/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`,
    getMockApiBaseUrl(),
  );
  const calendar = await fetch(url, { cache: 'no-store' });
  const headers = new Headers({ 'Cache-Control': 'no-store' });

  for (const name of ['Content-Type', 'Content-Disposition']) {
    const value = calendar.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  return new Response(calendar.body, { status: calendar.status, headers });
}
