import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const response = await fetchEventCalendar();

    if (!response.ok || !response.body) {
      return new Response('Calendar unavailable.', { status: response.ok ? 502 : response.status });
    }

    return new Response(response.body, {
      headers: {
        'Content-Type': response.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
        'Content-Disposition': response.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar unavailable.', { status: 502 });
  }
}
