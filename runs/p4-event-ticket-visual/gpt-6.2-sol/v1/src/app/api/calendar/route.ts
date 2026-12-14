import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const calendar = await fetchEventCalendar();

    if (!calendar.ok) {
      return new Response('Calendar download unavailable.', { status: calendar.status });
    }

    return new Response(calendar.body, {
      headers: {
        'Content-Type': calendar.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
        'Content-Disposition': calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar download unavailable.', { status: 502 });
  }
}
