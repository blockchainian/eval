import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendar = await fetchEventCalendar();

    return new Response(calendar.content, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${calendar.fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Calendar download failed', error);
    return new Response('The calendar file is unavailable. Please try again.', {
      status: 502,
    });
  }
}
