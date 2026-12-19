import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const calendar = await fetchEventCalendar();
    const contentType = calendar.headers.get('Content-Type');
    const disposition = calendar.headers.get('Content-Disposition');

    if (calendar.ok && calendar.body && contentType && disposition) {
      return new Response(calendar.body, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': disposition,
          'Cache-Control': 'no-store',
        },
      });
    }
  } catch {
    return new Response('Calendar unavailable.', { status: 502 });
  }

  return new Response('Calendar unavailable.', { status: 502 });
}
