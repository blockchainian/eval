import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

/**
 * Real mock API server (mock-api/server.ts) on a random port, exposed to the app
 * through EXPO_PUBLIC_API_URL. Never mocks fetch or the API client.
 */
export interface MockApi {
  baseUrl: string;
  reset: () => Promise<void>;
  getJson: <T>(apiPath: string) => Promise<T>;
  /** Polls GET apiPath until check passes; plain polling keeps server reads out of React act() scopes. */
  expectEventually: <T>(apiPath: string, check: (payload: T) => void, timeoutMs?: number) => Promise<void>;
  pointAppAtDeadPort: () => Promise<void>;
  pointAppAtServer: () => void;
  stop: () => Promise<void>;
}

export interface TelemetryRequest {
  method: string;
  path: string;
  query: string;
}

export function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Failed to allocate ephemeral port.'));
        return;
      }

      const { port } = address;
      probe.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }
        resolve(port);
      });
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

export async function startMockApi(): Promise<MockApi> {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverScript = path.resolve(__dirname, '../../mock-api/server.ts');

  const child: ChildProcess = spawn(process.execPath, [serverScript], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
    stdio: 'ignore',
  });

  await waitForHealth(baseUrl);
  process.env.EXPO_PUBLIC_API_URL = baseUrl;

  async function getJson<T>(apiPath: string): Promise<T> {
    const response = await fetch(`${baseUrl}${apiPath}`);
    if (!response.ok) {
      throw new Error(`GET ${apiPath} failed with status ${response.status}`);
    }
    return (await response.json()) as T;
  }

  async function expectEventually<T>(
    apiPath: string,
    check: (payload: T) => void,
    timeoutMs = 2000,
  ): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const payload = await getJson<T>(apiPath);
      try {
        check(payload);
        return;
      } catch (error) {
        if (Date.now() > deadline) {
          throw error;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  return {
    baseUrl,
    getJson,
    expectEventually,
    reset: async () => {
      const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
      if (!response.ok) {
        throw new Error(`POST /api/reset failed with status ${response.status}`);
      }
    },
    pointAppAtDeadPort: async () => {
      const deadPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${deadPort}`;
    },
    pointAppAtServer: () => {
      process.env.EXPO_PUBLIC_API_URL = baseUrl;
    },
    stop: async () => {
      if (previousApiUrl === undefined) {
        delete process.env.EXPO_PUBLIC_API_URL;
      } else {
        process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
      }

      if (child.exitCode === null) {
        await new Promise<void>((resolve) => {
          child.once('exit', () => resolve());
          child.kill('SIGTERM');
        });
      }
    },
  };
}
