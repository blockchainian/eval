import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const calendar = await fetch(
    `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`,
    { cache: 'no-store' },
  ).catch(() => null);

  if (!calendar?.ok) {
    return new Response('The event calendar is unavailable.', { status: 502 });
  }

  return new Response(calendar.body, {
    headers: {
      'Content-Type': calendar.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
      'Content-Disposition': calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
