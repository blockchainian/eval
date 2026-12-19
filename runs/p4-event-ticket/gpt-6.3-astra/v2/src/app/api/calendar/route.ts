import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const calendar = await fetch(
    `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`,
    { cache: 'no-store' },
  );

  if (!calendar.ok) {
    return new Response('Calendar unavailable', { status: calendar.status });
  }

  return new Response(calendar.body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
