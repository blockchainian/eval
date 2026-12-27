import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { fetchEventCalendar, getApiErrorMessage } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const eventCalendar = await fetchEventCalendar();

    return new Response(eventCalendar, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return Response.json({ error: getApiErrorMessage(error) }, { status: 502 });
  }
}
