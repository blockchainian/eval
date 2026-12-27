import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const calendarUrl = `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`;
  const calendarResponse = await fetch(calendarUrl, { cache: 'no-store' });

  if (!calendarResponse.ok) {
    return new Response('Calendar is unavailable.', { status: 502 });
  }

  return new Response(calendarResponse.body, {
    headers: {
      'Content-Type': calendarResponse.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
      'Content-Disposition':
        calendarResponse.headers.get('Content-Disposition') ??
        `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
