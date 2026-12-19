import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const url = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;
  const response = await fetch(url, { cache: 'no-store' });
  const headers = new Headers();

  for (const name of ['content-type', 'content-disposition', 'cache-control']) {
    const value = response.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  return new Response(response.body, { status: response.status, headers });
}
