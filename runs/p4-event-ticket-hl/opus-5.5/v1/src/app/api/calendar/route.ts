import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { fetchEventCalendar } from '@/lib/api/client';
import { describeApiError } from '@/lib/api/describe-error';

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
    return new Response(describeApiError(error), { status: 502 });
  }
}
