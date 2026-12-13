import { fetchEventCalendar } from '@/lib/api/client';
import { DEFAULT_EVENT_SLUG } from '@/config/env';

export async function GET(): Promise<Response> {
  const upstream = await fetchEventCalendar();

  return new Response(await upstream.text(), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition':
        upstream.headers.get('Content-Disposition') ??
        `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
