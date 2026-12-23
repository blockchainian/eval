import { defineConfig, devices } from '@playwright/test';
import { getMockApiBaseUrl } from './src/config/env';

const port = Number(process.env.PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run api',
      url: `${getMockApiBaseUrl()}/api/health`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run build && npm start',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
