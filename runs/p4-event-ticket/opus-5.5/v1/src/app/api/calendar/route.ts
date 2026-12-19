import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  const upstream = await fetchEventCalendar();
  if (!upstream.ok) {
    return new Response('Calendar is unavailable right now.', { status: 502 });
  }

  return new Response(await upstream.text(), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
