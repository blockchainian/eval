import { test as base, expect } from '@playwright/test';
import { getMockApiBaseUrl } from '../src/config/env';

/**
 * Playwright `test` that restores the mock API to its seed state before every test,
 * so mutations never leak between tests or runs.
 */
export const test = base.extend<{ resetMockApi: void }>({
  resetMockApi: [
    async ({ request }, use) => {
      const response = await request.post(`${getMockApiBaseUrl()}/api/reset`);
      expect(response.ok()).toBe(true);

      await use();
    },
    { auto: true },
  ],
});

export { expect };
