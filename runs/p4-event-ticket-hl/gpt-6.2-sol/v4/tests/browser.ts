import { test as base } from '@playwright/test';

export const test = process.platform === 'darwin' ? base.extend({
  // Single-process Chromium cannot open another context after closing its first.
  context: async ({ playwright, launchOptions, baseURL, viewport }, run) => {
    const browser = await playwright.chromium.launch(launchOptions);
    try {
      const context = await browser.newContext({ baseURL, viewport });
      await run(context);
    } finally {
      await browser.close();
    }
  },
}) : base;
