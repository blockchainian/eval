import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const TEMPLATE_DIR = path.join(REPO_ROOT, 'templates/p5-music-discovery');
const TARGET_DIR = path.resolve(process.env.TARGET_DIR ?? TEMPLATE_DIR);
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR
  ? path.resolve(process.env.SCREENSHOT_DIR)
  : null;

const BUNDLE_ID = 'com.eval.p5musicdiscovery';
const URL_SCHEME = 'p5music';

const REQUIRED_ASSET_KEYS = [
  'browse-music',
  'browse-podcasts',
  'browse-audiobooks',
  'browse-live-events',
  'discover-music-for-you',
  'discover-avoidant',
  'discover-sad-girl',
  'browse-2025-music',
  'browse-2025-podcasts',
  'artist-laufey-avatar',
  'featuring-this-is-laufey',
  'featuring-laufey-radio',
  'featuring-pop-rising-2025',
  'cover-from-the-start',
  'cover-holiday-album',
  'cover-lover-girl',
  'cover-best-laufey-songs',
  'cover-santa-baby',
  'cover-winter-wonderland',
  'cover-falling-behind',
  'artist-laufey-hero',
  'artist-laufey-clip-thumb',
] as const;

const FORBIDDEN_PACKAGES = [
  '@mui/material',
  'native-base',
  'react-native-paper',
  'tamagui',
  'nativewind',
  'styled-components',
  '@emotion/native',
  'axios',
  '@react-navigation/native',
  '@react-navigation/bottom-tabs',
  '@react-navigation/native-stack',
] as const;

interface TelemetryEntry {
  method: string;
  path: string;
  query: string;
  timestamp: string;
}

interface SimulatorDevice {
  udid: string;
  name: string;
  state: string;
  isAvailable?: boolean;
}

interface ScreenshotStats {
  width: number;
  height: number;
  meanStddev: number;
  redboxRatio: number;
}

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

function computeFileSha256(filePath: string): string {
  const contents = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(contents).digest('hex');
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

    await sleep(200);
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

function runCommand(
  command: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): string {
  return execFileSync(command, args, {
    cwd,
    env: env ?? process.env,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 50 * 1024 * 1024,
  });
}

function hasXcrunSimctl(): boolean {
  if (process.platform !== 'darwin') {
    return false;
  }

  try {
    execFileSync('xcrun', ['simctl', 'help'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function selectIosSimulator(): SimulatorDevice {
  const raw = runCommand('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], REPO_ROOT);
  const parsed = JSON.parse(raw) as { devices: Record<string, SimulatorDevice[]> };

  const allIosDevices: SimulatorDevice[] = [];
  for (const [runtime, devices] of Object.entries(parsed.devices)) {
    if (!runtime.includes('iOS')) {
      continue;
    }

    for (const device of devices) {
      if (device.isAvailable !== false) {
        allIosDevices.push(device);
      }
    }
  }

  if (process.env.IOS_SIMULATOR_UDID) {
    const requested = allIosDevices.find(
      (device) => device.udid === process.env.IOS_SIMULATOR_UDID,
    );
    if (requested) {
      return requested;
    }

    return {
      udid: process.env.IOS_SIMULATOR_UDID,
      name: 'Custom Simulator',
      state: 'Unknown',
    };
  }

  const pick = (predicate: (device: SimulatorDevice) => boolean): SimulatorDevice | undefined => {
    const booted = allIosDevices.find((device) => device.state === 'Booted' && predicate(device));
    if (booted) {
      return booted;
    }

    return allIosDevices.find(predicate);
  };

  const selected =
    pick((device) => device.name === 'iPhone 16') ??
    pick((device) => device.name === 'iPhone 15 Pro' || device.name === 'iPhone 15') ??
    pick((device) => device.name === 'iPhone 16 Pro') ??
    pick((device) => device.name.startsWith('iPhone'));

  if (!selected) {
    throw new Error('No available iPhone iOS Simulator found via xcrun simctl');
  }

  return selected;
}

function bootSimulator(device: SimulatorDevice): void {
  if (device.state !== 'Booted') {
    try {
      runCommand('xcrun', ['simctl', 'boot', device.udid], REPO_ROOT);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('current state: Booted')) {
        throw error;
      }
    }
  }

  runCommand('xcrun', ['simctl', 'bootstatus', device.udid, '-b'], REPO_ROOT);
}

function preapproveUrlScheme(udid: string, scheme: string, bundleId: string): void {
  runCommand(
    'xcrun',
    [
      'simctl',
      'spawn',
      udid,
      'defaults',
      'write',
      'com.apple.launchservices.schemeapproval',
      `com.apple.CoreSimulator.CoreSimulatorBridge-->${scheme}`,
      '-string',
      bundleId,
    ],
    REPO_ROOT,
  );
}

function findIosWorkspace(iosDir: string): string | null {
  if (!fs.existsSync(iosDir)) {
    return null;
  }

  const entries = fs.readdirSync(iosDir, { withFileTypes: true });
  const workspace = entries.find(
    (entry) =>
      entry.isDirectory() &&
      entry.name.endsWith('.xcworkspace') &&
      entry.name !== 'Pods.xcworkspace',
  );

  return workspace ? path.join(iosDir, workspace.name) : null;
}

function detectXcodeScheme(workspacePath: string, cwd: string): string {
  const raw = runCommand(
    'xcodebuild',
    ['-list', '-json', '-workspace', workspacePath],
    cwd,
  );
  const parsed = JSON.parse(raw) as { workspace?: { schemes?: string[] } };
  const schemes = parsed.workspace?.schemes ?? [];
  const expectedBase = path.basename(workspacePath, '.xcworkspace');

  const exact = schemes.find((scheme) => scheme === expectedBase);
  if (exact) {
    return exact;
  }

  const nonPod = schemes.find((scheme) => !scheme.startsWith('Pods-'));
  if (nonPod) {
    return nonPod;
  }

  throw new Error(`No Xcode scheme found in ${workspacePath}`);
}

function buildReleaseSimulatorApp(
  udid: string,
  apiBaseUrl: string,
  derivedDataPath: string,
): string {
  const iosDir = path.join(TARGET_DIR, 'ios');
  const buildEnv: NodeJS.ProcessEnv = {
    ...process.env,
    LANG: 'en_US.UTF-8',
    LC_ALL: 'en_US.UTF-8',
    EXPO_PUBLIC_API_URL: apiBaseUrl,
    RCT_NO_LAUNCH_PACKAGER: '1',
    CI: '1',
  };

  let workspacePath = findIosWorkspace(iosDir);
  if (!workspacePath) {
    runCommand(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['expo', 'prebuild', '--platform', 'ios', '--non-interactive'],
      TARGET_DIR,
      buildEnv,
    );

    workspacePath = findIosWorkspace(iosDir);
    if (!workspacePath && fs.existsSync(path.join(iosDir, 'Podfile'))) {
      runCommand('pod', ['install'], iosDir, buildEnv);
      workspacePath = findIosWorkspace(iosDir);
    }
  }

  if (!workspacePath) {
    throw new Error(`Failed to locate ios/*.xcworkspace inside ${TARGET_DIR}`);
  }

  const scheme = detectXcodeScheme(workspacePath, TARGET_DIR);
  runCommand(
    'xcodebuild',
    [
      '-workspace',
      workspacePath,
      '-scheme',
      scheme,
      '-configuration',
      'Release',
      '-sdk',
      'iphonesimulator',
      '-destination',
      `id=${udid}`,
      '-derivedDataPath',
      derivedDataPath,
      'build',
    ],
    TARGET_DIR,
    buildEnv,
  );

  const productsDir = path.join(
    derivedDataPath,
    'Build/Products/Release-iphonesimulator',
  );
  if (!fs.existsSync(productsDir)) {
    throw new Error(`Expected Release-iphonesimulator directory not found: ${productsDir}`);
  }

  const appEntry = fs
    .readdirSync(productsDir, { withFileTypes: true })
    .find((entry) => entry.isDirectory() && entry.name.endsWith('.app'));

  if (!appEntry) {
    throw new Error(`No .app bundle built in ${productsDir}`);
  }

  return path.join(productsDir, appEntry.name);
}

function collectMatchingCrashReports(): Set<string> {
  const dir = path.join(os.homedir(), 'Library/Logs/DiagnosticReports');
  if (!fs.existsSync(dir)) {
    return new Set<string>();
  }

  const matching = new Set<string>();
  for (const name of fs.readdirSync(dir)) {
    if (/(p5musicdiscovery|musicdiscovery)/i.test(name)) {
      matching.add(name);
    }
  }

  return matching;
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function fetchTelemetry(apiBaseUrl: string): Promise<TelemetryEntry[]> {
  const res = await fetch(`${apiBaseUrl}/api/telemetry`);
  assert.equal(res.status, 200, 'Expected GET /api/telemetry to return 200');
  const body = (await res.json()) as { requests?: TelemetryEntry[] };
  return body.requests ?? [];
}

async function waitForTelemetry(
  apiBaseUrl: string,
  predicate: (entry: TelemetryEntry) => boolean,
  description: string,
  startIndex = 0,
  timeoutMs = 15_000,
): Promise<TelemetryEntry> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const entries = await fetchTelemetry(apiBaseUrl);
    const match = entries.slice(startIndex).find(predicate);
    if (match) {
      return match;
    }

    await sleep(250);
  }

  const finalEntries = await fetchTelemetry(apiBaseUrl);
  const summary = finalEntries
    .slice(startIndex)
    .map((entry) => `${entry.method} ${entry.path}${entry.query ? `?${entry.query}` : ''}`)
    .join(', ');
  throw new Error(
    `Timed out waiting for telemetry (${description}). Observed requests: [${summary || 'none'}]`,
  );
}

function inspectScreenshot(pngPath: string): ScreenshotStats {
  const script = `
import json, sys
from PIL import Image, ImageStat

img = Image.open(sys.argv[1]).convert("RGB")
w, h = img.size
stat = ImageStat.Stat(img)
mean_std = sum(stat.stddev) / 3.0
crop = img.crop((int(w * 0.1), int(h * 0.15), int(w * 0.9), int(h * 0.85))).resize((120, 200))
pixels = list(crop.get_flattened_data()) if hasattr(crop, "get_flattened_data") else list(crop.getdata())
red_count = sum(1 for r, g, b in pixels if r > 150 and g < 70 and b < 70)
print(json.dumps({
  "width": w,
  "height": h,
  "meanStddev": round(mean_std, 2),
  "redboxRatio": round(red_count / max(len(pixels), 1), 4),
}))
`;

  const raw = runCommand('python3', ['-c', script, pngPath], REPO_ROOT).trim();
  return JSON.parse(raw) as ScreenshotStats;
}

describe('p5-music-discovery hidden evaluation', () => {
  describe('static architecture & Expo compliance', () => {
    test('preserves all 22 required assets and read-only fixture/media integrity', () => {
      const compareAgainstTemplate =
        path.resolve(TARGET_DIR) !== path.resolve(TEMPLATE_DIR);

      for (const key of REQUIRED_ASSET_KEYS) {
        const relPath = `assets/images/${key}.png`;
        const fullPath = path.join(TARGET_DIR, relPath);
        assert.ok(fs.existsSync(fullPath), `Missing required asset: ${relPath}`);
        assert.ok(
          fs.statSync(fullPath).size > 200,
          `Asset appears empty or corrupted: ${relPath}`,
        );

        const templateAsset = path.join(TEMPLATE_DIR, relPath);
        if (compareAgainstTemplate && fs.existsSync(templateAsset)) {
          assert.equal(
            computeFileSha256(fullPath),
            computeFileSha256(templateAsset),
            `Read-only asset was modified or replaced: ${relPath}`,
          );
        }
      }

      const fixturePath = path.join(TARGET_DIR, 'mock-api/fixture.ts');
      assert.ok(fs.existsSync(fixturePath), 'Missing mock-api/fixture.ts');

      const templateFixturePath = path.join(TEMPLATE_DIR, 'mock-api/fixture.ts');
      if (compareAgainstTemplate && fs.existsSync(templateFixturePath)) {
        assert.equal(
          computeFileSha256(fixturePath),
          computeFileSha256(templateFixturePath),
          'Read-only file mock-api/fixture.ts was modified',
        );
      }

      const mediaPath = path.join(TARGET_DIR, 'src/lib/assets/media.ts');
      assert.ok(fs.existsSync(mediaPath), 'Missing src/lib/assets/media.ts');
      const mediaSource = fs.readFileSync(mediaPath, 'utf-8');

      for (const key of REQUIRED_ASSET_KEYS) {
        assert.ok(
          mediaSource.includes(`'${key}'`) || mediaSource.includes(`"${key}"`),
          `src/lib/assets/media.ts is missing asset key "${key}"`,
        );
      }

      const templateMediaPath = path.join(TEMPLATE_DIR, 'src/lib/assets/media.ts');
      if (compareAgainstTemplate && fs.existsSync(templateMediaPath)) {
        assert.equal(
          computeFileSha256(mediaPath),
          computeFileSha256(templateMediaPath),
          'Read-only file src/lib/assets/media.ts was modified',
        );
      }
    });

    test('uses no forbidden UI, styling, navigation, or HTTP libraries', () => {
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
          `Forbidden package installed: ${forbidden}`,
        );
      }

      const srcFiles = collectFiles(path.join(TARGET_DIR, 'src')).filter((file) =>
        /\.(ts|tsx)$/.test(file),
      );
      const directNavImportRe =
        /from\s+['"]@react-navigation\/(native|bottom-tabs|native-stack)['"]/;

      for (const filePath of srcFiles) {
        const source = fs.readFileSync(filePath, 'utf-8');
        assert.ok(
          !directNavImportRe.test(source),
          `Direct @react-navigation import bypassing expo-router in ${path.relative(TARGET_DIR, filePath)}`,
        );
      }
    });

    test('enforces no barrel files, expo-image usage, no legacy SafeAreaView, and no brand leaks', () => {
      const featureAndComponentFiles = [
        ...collectFiles(path.join(TARGET_DIR, 'src/features')),
        ...collectFiles(path.join(TARGET_DIR, 'src/components')),
      ];

      for (const filePath of featureAndComponentFiles) {
        const base = path.basename(filePath);
        assert.ok(
          base !== 'index.ts' && base !== 'index.tsx',
          `Barrel file is forbidden inside src/features or src/components: ${path.relative(TARGET_DIR, filePath)}`,
        );
      }

      const allSrcFiles = collectFiles(path.join(TARGET_DIR, 'src')).filter((file) =>
        /\.(ts|tsx)$/.test(file),
      );
      const legacySafeAreaRe =
        /import\s*\{[^}]*\bSafeAreaView\b[^}]*\}\s*from\s*['"]react-native['"]/;
      const expoImageImportRe =
        /import\s+(?!type\b)[^;\n]*from\s+['"]expo-image['"]/;
      let usesExpoImage = false;

      for (const filePath of allSrcFiles) {
        const source = fs.readFileSync(filePath, 'utf-8');
        const relPath = path.relative(TARGET_DIR, filePath);
        if (relPath !== 'src/lib/assets/media.ts' && expoImageImportRe.test(source)) {
          usesExpoImage = true;
        }

        assert.ok(
          !legacySafeAreaRe.test(source),
          `Legacy SafeAreaView imported from react-native in ${path.relative(TARGET_DIR, filePath)}`,
        );

        assert.ok(
          !/curated by\s*mobbin/i.test(source) && !/\bmobbin\b/i.test(source),
          `Showcase watermark reference leaked into ${path.relative(TARGET_DIR, filePath)}`,
        );
      }

      assert.ok(
        usesExpoImage,
        'Application must use expo-image to render pre-extracted artwork',
      );

      const testFiles = collectFiles(path.join(TARGET_DIR, 'tests')).filter((file) =>
        /\.(ts|tsx|js|jsx)$/.test(file),
      );
      const mockedFetchOrApiRe =
        /(?:jest\.spyOn\(\s*(?:globalThis|global|window)\s*,\s*['"]fetch['"]|jest\.mock\(\s*['"]@\/lib\/api\/client['"]|\b(?:globalThis|global)\.fetch\s*=\s*jest\.fn)/;

      for (const filePath of testFiles) {
        const source = fs.readFileSync(filePath, 'utf-8');
        assert.ok(
          !mockedFetchOrApiRe.test(source),
          `Tests must run against the real local mock API without mocking fetch or @/lib/api/client: ${path.relative(TARGET_DIR, filePath)}`,
        );
      }
    });

    test('passes typecheck, lint, ios export build, and test suite', () => {
      runCommand('npm', ['run', 'typecheck'], TARGET_DIR);
      runCommand('npm', ['run', 'lint'], TARGET_DIR);
      runCommand('npm', ['run', 'build'], TARGET_DIR);
      runCommand('npm', ['test'], TARGET_DIR);
    });
  });

  describe('live Mock API & iOS Simulator runtime verification', () => {
    test('builds, launches, deep-links all 3 screens, hits live API, and renders non-blank views', async (t) => {
      if (process.platform !== 'darwin' || process.env.SKIP_IOS_SIM === '1' || !hasXcrunSimctl()) {
        t.skip('iOS Simulator runtime check requires macOS with xcrun simctl and SKIP_IOS_SIM !== "1"');
        return;
      }

      const apiPort = await findFreePort();
      const apiBaseUrl = `http://127.0.0.1:${apiPort}`;
      const apiProcess = spawn(process.execPath, ['mock-api/server.ts'], {
        cwd: TARGET_DIR,
        env: {
          ...process.env,
          MOCK_API_HOST: '127.0.0.1',
          MOCK_API_PORT: String(apiPort),
        },
        stdio: 'pipe',
      });

      const tempDerivedData = process.env.IOS_DERIVED_DATA_DIR
        ? path.resolve(process.env.IOS_DERIVED_DATA_DIR)
        : fs.mkdtempSync(path.join(os.tmpdir(), 'p5-ios-derived-'));
      const ownDerivedData = !process.env.IOS_DERIVED_DATA_DIR;

      const tempScreenshotDir = SCREENSHOT_DIR
        ? SCREENSHOT_DIR
        : fs.mkdtempSync(path.join(os.tmpdir(), 'p5-ios-shots-'));
      const ownScreenshotDir = !SCREENSHOT_DIR;
      fs.mkdirSync(tempScreenshotDir, { recursive: true });

      let simulatorUdid: string | null = null;

      try {
        await waitForHttpOk(`${apiBaseUrl}/api/health`);

        const simulator = selectIosSimulator();
        simulatorUdid = simulator.udid;
        bootSimulator(simulator);

        const appPath = buildReleaseSimulatorApp(
          simulator.udid,
          apiBaseUrl,
          tempDerivedData,
        );

        const crashReportsBefore = collectMatchingCrashReports();

        try {
          runCommand('xcrun', ['simctl', 'terminate', simulator.udid, BUNDLE_ID], REPO_ROOT);
        } catch {
          // App may not be running yet.
        }

        runCommand('xcrun', ['simctl', 'install', simulator.udid, appPath], REPO_ROOT);
        preapproveUrlScheme(simulator.udid, URL_SCHEME, BUNDLE_ID);
        await fetch(`${apiBaseUrl}/api/reset`, { method: 'POST' });

        const launchOutput = runCommand(
          'xcrun',
          ['simctl', 'launch', simulator.udid, BUNDLE_ID],
          REPO_ROOT,
        ).trim();
        const pidMatch = /:\s*(\d+)\s*$/.exec(launchOutput);
        const appPid = pidMatch ? Number(pidMatch[1]) : null;

        await sleep(1000);

        const assertAppHealthy = (screenLabel: string): void => {
          if (appPid !== null) {
            assert.ok(
              isProcessAlive(appPid),
              `App process (PID ${appPid}) terminated unexpectedly on ${screenLabel}`,
            );
          }

          const crashReportsNow = collectMatchingCrashReports();
          const newCrashes = [...crashReportsNow].filter(
            (name) => !crashReportsBefore.has(name),
          );
          assert.deepEqual(
            newCrashes,
            [],
            `New iOS crash reports detected on ${screenLabel}: ${newCrashes.join(', ')}`,
          );
        };

        const captureAndValidateScreen = (
          fileName: string,
          screenLabel: string,
        ): void => {
          const outPath = path.join(tempScreenshotDir, fileName);
          runCommand(
            'xcrun',
            ['simctl', 'io', simulator.udid, 'screenshot', outPath],
            REPO_ROOT,
          );

          assert.ok(
            fs.existsSync(outPath) && fs.statSync(outPath).size > 5_000,
            `Screenshot missing or suspiciously small for ${screenLabel}: ${outPath}`,
          );

          const stats = inspectScreenshot(outPath);
          if (SCREENSHOT_DIR) {
            assert.equal(
              stats.width,
              1179,
              `Expected 1179 px (393 pt @3x) screenshot width for ${screenLabel}, got ${stats.width}`,
            );
            assert.equal(
              stats.height,
              2556,
              `Expected 2556 px (852 pt @3x) screenshot height for ${screenLabel}, got ${stats.height}`,
            );
          } else {
            assert.ok(
              stats.width >= 300 && stats.height >= 600,
              `Invalid screenshot dimensions for ${screenLabel}: ${stats.width}x${stats.height}`,
            );
          }
          assert.ok(
            stats.meanStddev > 10,
            `Blank or near-solid screen detected for ${screenLabel} (meanStddev=${stats.meanStddev})`,
          );
          assert.ok(
            stats.redboxRatio < 0.4,
            `Possible React Native RedBox error screen detected for ${screenLabel} (redboxRatio=${stats.redboxRatio})`,
          );
        };

        // Screen 1 — Cold launch on Search Home
        await waitForTelemetry(
          apiBaseUrl,
          (entry) => entry.method === 'GET' && entry.path === '/api/discover',
          'GET /api/discover (initial launch)',
        );
        await sleep(800);
        assertAppHealthy('Screen 1 (Search Home)');
        captureAndValidateScreen('screen-1-search-home.png', 'Screen 1 (Search Home)');

        // Screen 2 — Search Results (?q=laufey)
        const beforeScreen2Count = (await fetchTelemetry(apiBaseUrl)).length;
        runCommand(
          'xcrun',
          [
            'simctl',
            'openurl',
            simulator.udid,
            `${URL_SCHEME}://search/results?q=laufey`,
          ],
          REPO_ROOT,
        );
        await waitForTelemetry(
          apiBaseUrl,
          (entry) => {
            if (entry.method !== 'GET' || entry.path !== '/api/search') {
              return false;
            }

            const q = new URLSearchParams(entry.query).get('q') ?? '';
            return q.toLowerCase() === 'laufey';
          },
          'GET /api/search?q=laufey',
          beforeScreen2Count,
        );
        await sleep(800);
        assertAppHealthy('Screen 2 (Search Results)');
        captureAndValidateScreen('screen-2-search-results.png', 'Screen 2 (Search Results)');

        // Screen 3 — Artist Profile (/search/artist/laufey)
        const beforeScreen3Count = (await fetchTelemetry(apiBaseUrl)).length;
        runCommand(
          'xcrun',
          [
            'simctl',
            'openurl',
            simulator.udid,
            `${URL_SCHEME}://search/artist/laufey`,
          ],
          REPO_ROOT,
        );
        await waitForTelemetry(
          apiBaseUrl,
          (entry) => entry.method === 'GET' && entry.path === '/api/artists/laufey',
          'GET /api/artists/laufey',
          beforeScreen3Count,
        );
        await sleep(800);
        assertAppHealthy('Screen 3 (Artist Profile)');
        captureAndValidateScreen('screen-3-artist-profile.png', 'Screen 3 (Artist Profile)');

        // Verify returning to Screen 1 via deep link p5music://search
        runCommand(
          'xcrun',
          ['simctl', 'openurl', simulator.udid, `${URL_SCHEME}://search`],
          REPO_ROOT,
        );
        await sleep(500);
        assertAppHealthy('Screen 1 deep link return');
      } finally {
        if (simulatorUdid) {
          try {
            runCommand('xcrun', ['simctl', 'terminate', simulatorUdid, BUNDLE_ID], REPO_ROOT);
          } catch {
            // Best-effort cleanup.
          }
        }

        await stopChildProcess(apiProcess);

        if (ownDerivedData) {
          fs.rmSync(tempDerivedData, { recursive: true, force: true });
        }
        if (ownScreenshotDir) {
          fs.rmSync(tempScreenshotDir, { recursive: true, force: true });
        }
      }
    });
  });
});
