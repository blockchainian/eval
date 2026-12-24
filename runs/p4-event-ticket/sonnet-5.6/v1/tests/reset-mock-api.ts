import { expect, type APIRequestContext } from '@playwright/test';

export async function resetMockApi(request: APIRequestContext) {
  const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
  const response = await request.post(`${mockApiUrl}/api/reset`);
  expect(response.ok()).toBe(true);
}
