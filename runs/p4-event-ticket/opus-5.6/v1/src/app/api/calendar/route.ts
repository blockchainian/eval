import { fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const { icsContent, contentDisposition } = await fetchEventCalendar();

    return new Response(icsContent, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error(error);
    return new Response('The calendar file is unavailable. Please try again.', {
      status: 502,
    });
  }
}
