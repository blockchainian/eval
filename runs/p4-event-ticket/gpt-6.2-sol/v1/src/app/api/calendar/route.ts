import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  try {
    const url = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;
    const response = await fetch(url, { cache: 'no-store' });

    if (response.ok && response.body) {
      return new Response(response.body, {
        headers: {
          'Content-Type': response.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
          'Content-Disposition': response.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
          'Cache-Control': 'no-store',
        },
      });
    }
  } catch {
    // The download can be retried when the upstream is reachable again.
  }

  return new Response('Calendar download is temporarily unavailable.', { status: 502 });
}
