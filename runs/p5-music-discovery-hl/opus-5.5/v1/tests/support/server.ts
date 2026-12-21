import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

function findAvailablePort(): Promise<number> {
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

export async function readSearchQueries() {
  const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/telemetry`);
  expect(response.ok).toBe(true);
  const { requests }: { requests: { path: string; query: string }[] } = await response.json();

  return requests
    .filter(request => request.path === '/api/search')
    .map(request => new URLSearchParams(request.query).get('q'))
    .filter(Boolean);
}

export async function withMissingEndpoint(run: () => Promise<void>) {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
  try {
    await run();
  } finally {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  }
}

export function useTestServer() {
  let apiProcess: ChildProcess | null = null;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    const port = await findAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const serverScript = path.resolve(__dirname, '../../mock-api/server.ts');

    apiProcess = spawn(process.execPath, [serverScript], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(baseUrl);
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  });

  beforeEach(async () => {
    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, {
      method: 'POST',
    });
    expect(response.ok).toBe(true);
    await response.text();
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (apiProcess && apiProcess.exitCode === null) {
      const processToStop = apiProcess;
      await new Promise<void>((resolve) => {
        processToStop.once('exit', () => resolve());
        processToStop.kill('SIGTERM');
      });
    }
  });
}
