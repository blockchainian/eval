import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendarResponse = await fetchEventCalendar();

    return new Response(calendarResponse.body, {
      headers: {
        'Content-Type':
          calendarResponse.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
        'Content-Disposition':
          calendarResponse.headers.get('Content-Disposition') ??
          'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Failed to load the event calendar.', error);
    return Response.json({ error: 'The calendar is unavailable.' }, { status: 502 });
  }
}
