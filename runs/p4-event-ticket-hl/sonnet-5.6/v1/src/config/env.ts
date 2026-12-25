export const DEFAULT_EVENT_SLUG = 'ruby-sg-november-meetup';

export function getMockApiBaseUrl(): string {
  return process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
}
