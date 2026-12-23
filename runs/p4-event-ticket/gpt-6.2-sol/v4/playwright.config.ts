import { defineConfig, devices } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

function findLocalHeadlessShell() {
  const browserDirectory = new URL('./node_modules/playwright-core/.local-browsers/', import.meta.url);
  if (!existsSync(browserDirectory)) {
    return undefined;
  }

  const platform = process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux';
  const architecture = process.arch === 'x64' && platform !== 'mac' ? `${platform}64` : `${platform}-${process.arch}`;
  const executable = platform === 'win' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell';

  for (const directory of readdirSync(browserDirectory)) {
    if (directory.startsWith('chromium_headless_shell-')) {
      const path = new URL(`${directory}/chrome-headless-shell-${architecture}/${executable}`, browserDirectory);
      if (existsSync(path)) {
        return fileURLToPath(path);
      }
    }
  }

  return undefined;
}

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
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { executablePath: findLocalHeadlessShell() },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run dev -- --production',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
