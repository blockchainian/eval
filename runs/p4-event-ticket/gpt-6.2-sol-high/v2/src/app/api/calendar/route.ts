import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  let calendar: Response;

  try {
    calendar = await fetchEventCalendar();
  } catch {
    return new Response('Calendar is temporarily unavailable.', { status: 502 });
  }

  if (!calendar.ok) {
    return new Response('Calendar is unavailable.', { status: calendar.status });
  }

  return new Response(calendar.body, {
    headers: {
      'Content-Type': calendar.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
      'Content-Disposition': calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
