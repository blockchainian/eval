import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const url = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;
  try {
    const calendar = await fetch(url, { cache: 'no-store' });
    if (!calendar.ok) {
      return new Response('Calendar unavailable.', { status: calendar.status });
    }

    return new Response(calendar.body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar unavailable.', { status: 502 });
  }
}
