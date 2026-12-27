import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendarResponse = await fetchEventCalendar();

    return new Response(calendarResponse.body, {
      headers: {
        'Content-Type': calendarResponse.headers.get('content-type') ?? 'text/calendar',
        'Content-Disposition': calendarResponse.headers.get('content-disposition') ?? 'attachment',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return new Response(error.message, { status: error.status });
    }
    throw error;
  }
}
