import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');

export interface MockApi {
  readonly baseUrl: string;
  request<T>(pathname: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<T>;
  /** Re-reads a GET endpoint until the predicate holds (mutations settle asynchronously). */
  until<T>(pathname: string, predicate: (payload: T) => boolean): Promise<T>;
}

const MAX_POLL_ATTEMPTS = 200;

function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Failed to allocate an ephemeral port.'));
        return;
      }

      probe.close(() => resolve(address.port));
    });
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

/**
 * Boots the real mock API server for the current test file, points the app's
 * API client at it, and resets server state before every test.
 */
export function setupMockApi(): MockApi {
  let child: ChildProcess | null = null;
  let baseUrl = '';
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  const api: MockApi = {
    get baseUrl() {
      return baseUrl;
    },
    async request<T>(pathname: string, init?: { method?: 'GET' | 'POST'; body?: unknown }) {
      const response = await fetch(`${baseUrl}${pathname}`, {
        method: init?.method ?? 'GET',
        headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      return (await response.json()) as T;
    },
    async until<T>(pathname: string, predicate: (payload: T) => boolean) {
      let payload = await api.request<T>(pathname);
      for (let attempt = 1; attempt < MAX_POLL_ATTEMPTS && !predicate(payload); attempt += 1) {
        payload = await api.request<T>(pathname);
      }

      expect(predicate(payload)).toBe(true);
      return payload;
    },
  };

  beforeAll(async () => {
    const port = await findAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [SERVER_SCRIPT], {
      env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
      stdio: 'ignore',
    });
    await waitForHealth(baseUrl);
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
    await api.request('/api/reset', { method: 'POST' });
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    const running = child;
    if (running && running.exitCode === null) {
      await new Promise<void>((resolve) => {
        running.once('exit', () => resolve());
        running.kill('SIGTERM');
      });
    }
  });

  return api;
}
