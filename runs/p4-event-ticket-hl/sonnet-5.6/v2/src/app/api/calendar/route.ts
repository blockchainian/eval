import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const calendarUrl = `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`;
  const calendarResponse = await fetch(calendarUrl, { cache: 'no-store' });
  if (!calendarResponse.ok) {
    return new Response('Calendar is unavailable.', { status: 502 });
  }

  return new Response(await calendarResponse.text(), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
    },
  });
}
