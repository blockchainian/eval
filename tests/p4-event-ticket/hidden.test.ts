import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const TARGET_DIR = path.resolve(
  process.env.TARGET_DIR ?? path.join(REPO_ROOT, 'templates/p4-event-ticket'),
);
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR
  ? path.resolve(process.env.SCREENSHOT_DIR)
  : null;

const FORBIDDEN_PACKAGES = [
  '@mui/material',
  'antd',
  '@chakra-ui/react',
  '@mantine/core',
  'styled-components',
  '@emotion/react',
  'react-router-dom',
];

const REQUIRED_PUBLIC_ASSETS = [
  'public/images/event-cover.png',
  'public/images/community-logo.png',
  'public/images/singapore-badge.png',
  'public/images/apple-wallet.svg',
  'public/images/ticket-qr.png',
  'public/images/avatars/alex-smith.png',
  'public/images/avatars/ted-johansson.png',
  'public/images/avatars/onur-ozer.png',
  'public/images/avatars/elisha-tan.png',
  'public/images/avatars/ryan-teo.png',
  'public/images/avatars/mei-lin.png',
  'public/images/avatars/marcus-lim.png',
  'public/images/avatars/rajesh-nair.png',
];

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else {
      results.push(fullPath);
    }
  }

  return results;
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to allocate port')));
        return;
      }

      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHttpOk(url: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }

      lastError = new Error(`HTTP ${res.status} from ${url}`);
    } catch (error) {
      lastError = error;
    }

    await new Promise((r) => setTimeout(r, 200));
  }

  throw new Error(`Timed out waiting for ${url}: ${String(lastError)}`);
}

function stopChildProcess(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.killed) {
      resolve();
      return;
    }

    child.once('exit', () => resolve());
    child.kill('SIGTERM');
    setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }, 3000).unref();
  });
}

function runCommand(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function hasAgentBrowser(): boolean {
  try {
    execFileSync('which', ['agent-browser'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function runBrowser(session: string, args: string[]): string {
  return execFileSync('agent-browser', ['--session', session, ...args], {
    cwd: TARGET_DIR,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function decodeHtmlEntities(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replaceAll('\u2019', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"');
}

describe('p4-event-ticket hidden evaluation', () => {
  describe('static architecture & next-style-guide compliance', () => {
    test('preserves all required pre-extracted image assets', () => {
      for (const relPath of REQUIRED_PUBLIC_ASSETS) {
        const fullPath = path.join(TARGET_DIR, relPath);
        assert.ok(fs.existsSync(fullPath), `Missing required asset: ${relPath}`);
        assert.ok(
          fs.statSync(fullPath).size > 200,
          `Asset appears empty or corrupted: ${relPath}`,
        );
      }
    });

    test('uses no competing UI/CSS-in-JS or SPA router libraries', () => {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(TARGET_DIR, 'package.json'), 'utf-8'),
      ) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const installed = new Set([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]);

      for (const forbidden of FORBIDDEN_PACKAGES) {
        assert.ok(
          !installed.has(forbidden),
          `Forbidden competing library installed: ${forbidden}`,
        );
      }
    });

    test('enforces server-first page entry, no barrel files, next/image usage, and no Mobbin footer', () => {
      const pagePath = path.join(TARGET_DIR, 'src/app/page.tsx');
      const pageSource = fs.readFileSync(pagePath, 'utf-8');
      assert.ok(
        !/^\s*['"]use client['"]/.test(pageSource),
        'src/app/page.tsx must stay a Server Component (push "use client" to interactive leaves)',
      );

      const featureAndComponentFiles = [
        ...collectFiles(path.join(TARGET_DIR, 'src/features')),
        ...collectFiles(path.join(TARGET_DIR, 'src/components')),
      ];

      for (const filePath of featureAndComponentFiles) {
        const base = path.basename(filePath);
        assert.ok(
          base !== 'index.ts' && base !== 'index.tsx',
          `Barrel file is forbidden by next-style-guide: ${path.relative(TARGET_DIR, filePath)}`,
        );
      }

      const allSrcFiles = collectFiles(path.join(TARGET_DIR, 'src')).filter((f) =>
        /\.(ts|tsx)$/.test(f),
      );
      let usesNextImage = false;
      for (const filePath of allSrcFiles) {
        const source = fs.readFileSync(filePath, 'utf-8');
        if (source.includes("from 'next/image'") || source.includes('from "next/image"')) {
          usesNextImage = true;
        }

        assert.ok(
          !/curated by/i.test(source),
          `Mobbin showcase footer text leaked into ${path.relative(TARGET_DIR, filePath)}`,
        );
      }

      assert.ok(
        usesNextImage,
        'Application must use next/image for rendering raster event images and avatars',
      );
    });

    test('passes typecheck, eslint, and production next build', () => {
      runCommand('npm', ['run', 'typecheck'], TARGET_DIR);
      runCommand('npm', ['run', 'lint'], TARGET_DIR);
      runCommand('npm', ['run', 'build'], TARGET_DIR);
    });
  });

  describe('production SSR, live API integration & browser UX verification', () => {
    test('renders exact SSR content, reflects live API mutations, passes responsive/modal/perf checks', async () => {
      const apiPort = await findFreePort();
      const webPort = await findFreePort();
      const apiBaseUrl = `http://127.0.0.1:${apiPort}`;
      const webBaseUrl = `http://127.0.0.1:${webPort}`;

      const apiProcess = spawn(process.execPath, ['mock-api/server.ts'], {
        cwd: TARGET_DIR,
        env: {
          ...process.env,
          MOCK_API_HOST: '127.0.0.1',
          MOCK_API_PORT: String(apiPort),
        },
        stdio: 'pipe',
      });

      const webProcess = spawn(
        process.platform === 'win32' ? 'npx.cmd' : 'npx',
        ['next', 'start', '-H', '127.0.0.1', '-p', String(webPort)],
        {
          cwd: TARGET_DIR,
          env: {
            ...process.env,
            MOCK_API_URL: apiBaseUrl,
            NODE_ENV: 'production',
          },
          stdio: 'pipe',
        },
      );

      try {
        await waitForHttpOk(`${apiBaseUrl}/api/health`);
        await waitForHttpOk(`${webBaseUrl}/`);

        // 1. Verify initial SSR HTML renders complete event detail without client spinner waterfall
        const initialRes = await fetch(`${webBaseUrl}/`);
        assert.equal(initialRes.status, 200);
        const initialHtml = decodeHtmlEntities(await initialRes.text());

        const expectedTexts = [
          'Ruby SG November Meetup',
          'Singapore',
          'Wednesday, November 13',
          '6:30 PM - 8:30 PM GMT+8',
          'ARC 380',
          'RubySG Meetups',
          'Ted Johansson',
          'Onur Ozer',
          '37 Going',
          'Elisha Tan, Ryan Teo and 35 others',
          "You're In",
          'alexsmith.mobbin+1@gmail.com',
          'Add to Calendar',
          'Invite a Friend',
          'Get Ready for the Event',
          'Build and deploy a Rails 8 app in under 30 mins',
          'The One Person Framework',
        ];

        for (const text of expectedTexts) {
          assert.ok(
            initialHtml.includes(text),
            `Initial SSR HTML missing required text from mock API: "${text}"`,
          );
        }

        // 2. Verify live API integration (not hardcoded): mutate mock API and verify SSR reflects change
        const cancelRes = await fetch(
          `${apiBaseUrl}/api/events/ruby-sg-november-meetup/registration/cancel`,
          { method: 'POST' },
        );
        assert.equal(cancelRes.status, 200);

        const afterCancelHtml = decodeHtmlEntities(
          await (await fetch(`${webBaseUrl}/`)).text(),
        );
        assert.ok(
          afterCancelHtml.includes('36 Going'),
          'SSR HTML did not reflect live API update (expected "36 Going" after cancel)',
        );

        await fetch(`${apiBaseUrl}/api/reset`, { method: 'POST' });

        // 3. Verify calendar .ics route handler
        const calendarRes = await fetch(`${webBaseUrl}/api/calendar`);
        assert.equal(calendarRes.status, 200, 'Expected GET /api/calendar to serve .ics download');
        assert.match(
          calendarRes.headers.get('content-type') ?? '',
          /text\/calendar/i,
          'GET /api/calendar must return Content-Type: text/calendar',
        );
        const icsText = await calendarRes.text();
        assert.match(icsText, /BEGIN:VCALENDAR/);
        assert.match(icsText, /Ruby SG November Meetup/);

        // 4. Browser verification across Desktop (1440x900), Tablet (834x1194), Mobile (390x844)
        if (!hasAgentBrowser()) {
          return;
        }

        const session = `p4eval${Date.now()}`;
        try {
          const viewports: Array<{ name: string; width: number; height: number }> = [
            { name: 'desktop', width: 1440, height: 900 },
            { name: 'tablet', width: 834, height: 1194 },
            { name: 'mobile', width: 390, height: 844 },
          ];

          for (const vp of viewports) {
            runBrowser(session, ['set', 'viewport', String(vp.width), String(vp.height)]);
            runBrowser(session, ['open', `${webBaseUrl}/`]);
            runBrowser(session, ['wait', '500']);

            const checkScript = Buffer.from(
              `(() => {
                const imgs = Array.from(document.querySelectorAll('img'));
                const brokenImgs = imgs
                  .filter((img) => !img.complete || img.naturalWidth === 0)
                  .map((img) => img.getAttribute('src') || img.alt);
                return JSON.stringify({
                  scrollWidth: document.documentElement.scrollWidth,
                  innerWidth: window.innerWidth,
                  imgCount: imgs.length,
                  brokenImgs,
                  hasMobbinFooter: /curated by\\s*mobbin/i.test(document.body.innerText),
                });
              })()`,
            ).toString('base64');

            const rawResult = runBrowser(session, ['eval', '-b', checkScript]).trim();
            const parsed = JSON.parse(JSON.parse(rawResult)) as {
              scrollWidth: number;
              innerWidth: number;
              imgCount: number;
              brokenImgs: string[];
              hasMobbinFooter: boolean;
            };

            assert.ok(
              parsed.scrollWidth <= parsed.innerWidth + 1,
              `Horizontal overflow at ${vp.name} (${vp.width}x${vp.height}): scrollWidth=${parsed.scrollWidth} > innerWidth=${parsed.innerWidth}`,
            );
            assert.ok(
              parsed.imgCount >= 8,
              `Expected at least 8 rendered images at ${vp.name}, got ${parsed.imgCount}`,
            );
            assert.deepEqual(
              parsed.brokenImgs,
              [],
              `Broken images at ${vp.name}: ${parsed.brokenImgs.join(', ')}`,
            );
            assert.equal(
              parsed.hasMobbinFooter,
              false,
              `Unexpected Mobbin footer rendered at ${vp.name}`,
            );

            if (SCREENSHOT_DIR) {
              fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
              runBrowser(session, [
                'screenshot',
                path.join(SCREENSHOT_DIR, `screen1-${vp.name}.png`),
              ]);
            }
          }

          // 5. Verify Screen 2: Ticket QR Code Pass Modal (Desktop)
          runBrowser(session, ['set', 'viewport', '1440', '900']);
          runBrowser(session, ['open', `${webBaseUrl}/`]);
          runBrowser(session, ['wait', '400']);

          const openQrScript = Buffer.from(
            `(() => {
              const candidates = Array.from(document.querySelectorAll('button, [role="button"]'));
              const qrBtn = candidates.find((el) => {
                const label = (
                  el.getAttribute('aria-label') ||
                  el.getAttribute('title') ||
                  el.textContent ||
                  ''
                ).toLowerCase();
                return label.includes('qr') || label.includes('ticket');
              });
              if (!qrBtn) return JSON.stringify({ found: false });
              qrBtn.click();
              return JSON.stringify({ found: true });
            })()`,
          ).toString('base64');

          const clickRes = JSON.parse(
            JSON.parse(runBrowser(session, ['eval', '-b', openQrScript]).trim()),
          ) as { found: boolean };
          assert.ok(
            clickRes.found,
            'Could not find an accessible button (aria-label/text containing "QR" or "ticket") to open the Ticket QR modal',
          );

          runBrowser(session, ['wait', '350']);

          const verifyDialogScript = Buffer.from(
            `(() => {
              const dialog = document.querySelector('[role="dialog"]');
              if (!dialog) return JSON.stringify({ open: false });
              const text = dialog.innerText;
              const qrImg = Array.from(dialog.querySelectorAll('img')).find((img) =>
                (img.getAttribute('src') || '').includes('ticket-qr') ||
                (img.alt || '').toLowerCase().includes('qr')
              );
              return JSON.stringify({
                open: true,
                hasTitle: text.includes('Ruby SG November Meetup'),
                hasName: text.includes('Alex Smith'),
                hasEmail: text.includes('alexsmith.mobbi'),
                qrLoaded: Boolean(qrImg && qrImg.complete && qrImg.naturalWidth > 0),
              });
            })()`,
          ).toString('base64');

          const dialogState = JSON.parse(
            JSON.parse(runBrowser(session, ['eval', '-b', verifyDialogScript]).trim()),
          ) as {
            open: boolean;
            hasTitle: boolean;
            hasName: boolean;
            hasEmail: boolean;
            qrLoaded: boolean;
          };

          assert.equal(dialogState.open, true, 'Ticket QR modal with role="dialog" did not open');
          assert.equal(dialogState.hasTitle, true, 'Ticket modal missing event title');
          assert.equal(dialogState.hasName, true, 'Ticket modal missing attendee name');
          assert.equal(dialogState.hasEmail, true, 'Ticket modal missing attendee email');
          assert.equal(dialogState.qrLoaded, true, 'Ticket modal QR image did not load');

          if (SCREENSHOT_DIR) {
            runBrowser(session, [
              'screenshot',
              path.join(SCREENSHOT_DIR, 'screen2-ticket-modal-desktop.png'),
            ]);
          }

          // Press Escape and verify modal dismisses cleanly
          runBrowser(session, ['press', 'Escape']);
          runBrowser(session, ['wait', '250']);

          const afterEscScript = Buffer.from(
            `JSON.stringify({ stillOpen: Boolean(document.querySelector('[role="dialog"]')) })`,
          ).toString('base64');
          const afterEsc = JSON.parse(
            JSON.parse(runBrowser(session, ['eval', '-b', afterEscScript]).trim()),
          ) as { stillOpen: boolean };
          assert.equal(afterEsc.stillOpen, false, 'Ticket QR modal did not close on Escape key');

          // 6. Verify Core Web Vitals (CLS <= 0.05) and zero runtime page errors
          const vitalsJson = JSON.parse(
            runBrowser(session, ['vitals', `${webBaseUrl}/`, '--json']).trim(),
          ) as {
            data?: { cls?: number | null; lcp?: number | null };
            cls?: number | null;
          };
          const cls = vitalsJson.data?.cls ?? vitalsJson.cls ?? 0;
          if (typeof cls === 'number') {
            assert.ok(cls <= 0.05, `CLS exceeded threshold (<= 0.05): got ${cls}`);
          }

          const errorsOutput = runBrowser(session, ['errors']).trim();
          const appErrorBlocks = errorsOutput
            .split(/\n(?=✗ )/)
            .map((block) => block.trim())
            .filter(
              (block) =>
                block.length > 0 &&
                !/^no.*errors/i.test(block) &&
                !block.includes('chrome-extension://'),
            );
          assert.deepEqual(
            appErrorBlocks,
            [],
            `Uncaught runtime browser errors detected:\n${appErrorBlocks.join('\n')}`,
          );
        } finally {
          try {
            runBrowser(session, ['close']);
          } catch {
            // Browser session may already be closed.
          }
        }
      } finally {
        await Promise.all([stopChildProcess(webProcess), stopChildProcess(apiProcess)]);
      }
    });
  });
});
