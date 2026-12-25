import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  try {
    const calendar = await fetchEventCalendar();
    if (calendar.ok) {
      // The mock API serializes calendar line separators as literal escapes.
      const contents = (await calendar.text()).replaceAll('\\r\\n', '\r\n');
      const headers = new Headers({
        'Cache-Control': 'no-store',
        'Content-Type': 'text/calendar; charset=utf-8',
      });
      const disposition = calendar.headers.get('Content-Disposition');
      if (disposition) {
        headers.set('Content-Disposition', disposition);
      }

      return new Response(contents, { headers });
    }
  } catch {
    // Return the same gateway response for network and upstream failures.
  }

  return new Response('Calendar download is unavailable.', { status: 502 });
}
