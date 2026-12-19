import type { EventDetail } from '@/types/event';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const eventPath = '/api/events/ruby-sg-november-meetup';

export async function resetMockApi(): Promise<void> {
  const response = await fetch(`${mockApiUrl}/api/reset`, { method: 'POST' });

  if (!response.ok) {
    throw new Error(`Mock API reset failed with status ${response.status}`);
  }
}

export async function fetchMockEvent(): Promise<EventDetail> {
  const response = await fetch(`${mockApiUrl}${eventPath}`, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Mock API event fetch failed with status ${response.status}`);
  }

  return (await response.json()) as EventDetail;
}
