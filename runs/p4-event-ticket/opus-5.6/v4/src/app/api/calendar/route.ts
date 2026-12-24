import { DEFAULT_EVENT_SLUG } from '@/config/env';
import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const calendar = await fetchEventCalendar();

    return new Response(calendar, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('The calendar file is unavailable. Please try again later.', {
      status: 502,
    });
  }
}
