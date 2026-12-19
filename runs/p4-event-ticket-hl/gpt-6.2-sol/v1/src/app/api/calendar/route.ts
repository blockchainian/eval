import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const calendar = await fetchEventCalendar();

    return new Response(calendar.body, {
      headers: {
        'Content-Type': calendar.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
        'Content-Disposition': calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const status = error instanceof ApiRequestError && error.status === 404 ? 404 : 502;
    return new Response('The event calendar is unavailable.', { status });
  }
}
