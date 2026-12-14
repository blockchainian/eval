import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const calendar = await fetchEventCalendar(DEFAULT_EVENT_SLUG);
    return new Response(calendar, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : 502;
    return Response.json({ error: 'Calendar file is unavailable.' }, { status });
  }
}
