import type { Page } from '@playwright/test';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

// Restores the mock API fixture and waits for the page to hydrate.
export async function openHome(page: Page) {
  await page.request.post(`${mockApiUrl}/api/reset`);
  await page.goto('/', { waitUntil: 'networkidle' });
}
