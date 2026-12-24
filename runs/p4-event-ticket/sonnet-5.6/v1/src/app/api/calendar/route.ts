import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  const calendar = await fetchEventCalendar();
  const headers = new Headers();

  for (const headerName of ['Content-Type', 'Content-Disposition']) {
    const headerValue = calendar.headers.get(headerName);
    if (headerValue) {
      headers.set(headerName, headerValue);
    }
  }

  return new Response(calendar.body, { status: calendar.status, headers });
}
