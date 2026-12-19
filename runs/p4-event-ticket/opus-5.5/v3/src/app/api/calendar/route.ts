import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  let calendar: string;
  try {
    calendar = await fetchEventCalendar(DEFAULT_EVENT_SLUG);
  } catch {
    return Response.json({ error: 'Calendar is unavailable right now.' }, { status: 502 });
  }

  return new Response(calendar, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
