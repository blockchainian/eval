import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

/** Runs the real mock API on a free port for the surrounding test suite. */
export function useMockApiServer(): void {
  let apiProcess: ChildProcess;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    const port = await findAvailablePort();
    const apiBaseUrl = `http://127.0.0.1:${port}`;

    apiProcess = spawn(
      process.execPath,
      [path.resolve(__dirname, '../../mock-api/server.ts')],
      {
        env: { ...process.env, MOCK_API_PORT: String(port) },
        stdio: 'ignore',
      },
    );
    await waitForHealth(apiBaseUrl);
    process.env.EXPO_PUBLIC_API_URL = apiBaseUrl;
  });

  beforeEach(async () => {
    await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, {
      method: 'POST',
    });
  });

  afterAll(async () => {
    process.env.EXPO_PUBLIC_API_URL = previousApiUrl ?? '';

    const exit = new Promise((resolve) => apiProcess.once('exit', resolve));
    apiProcess.kill('SIGTERM');
    await exit;
  });
}

function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

async function waitForHealth(apiBaseUrl: string): Promise<void> {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${apiBaseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Mock API did not become healthy at ${apiBaseUrl}`);
}
