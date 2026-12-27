import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendar = await fetchEventCalendar();

    return new Response(calendar.body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition':
          calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Calendar download failed', error);
    return Response.json({ error: 'The calendar file is unavailable.' }, { status: 502 });
  }
}
