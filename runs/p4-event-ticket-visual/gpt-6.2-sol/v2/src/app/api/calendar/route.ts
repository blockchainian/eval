import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  try {
    const upstream = await fetch(
      `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`,
      { cache: 'no-store' },
    );
    if (!upstream.ok || !upstream.body || !upstream.headers.get('content-type')?.startsWith('text/calendar')) {
      return new Response('Calendar is unavailable.', { status: 502 });
    }

    return new Response(upstream.body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': upstream.headers.get('content-disposition') ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar is unavailable.', { status: 502 });
  }
}
