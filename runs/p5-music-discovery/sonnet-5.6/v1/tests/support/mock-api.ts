import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

export interface MockApi {
  baseUrl: string;
  reset: () => Promise<void>;
  stop: () => Promise<void>;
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

async function waitForHealth(baseUrl: string): Promise<void> {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const isHealthy = await fetch(`${baseUrl}/api/health`).then(
      (response) => response.ok,
      () => false,
    );
    if (isHealthy) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

/** Starts the real mock API on a free port and points the app client at it. */
export async function startMockApi(): Promise<MockApi> {
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverScript = path.resolve(__dirname, '../../mock-api/server.ts');
  const child: ChildProcess = spawn(process.execPath, [serverScript], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
    stdio: 'ignore',
  });

  await waitForHealth(baseUrl);
  process.env.EXPO_PUBLIC_API_URL = baseUrl;

  return {
    baseUrl,
    reset: async () => {
      await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    },
    stop: () =>
      new Promise((resolve) => {
        child.once('exit', () => resolve());
        child.kill('SIGTERM');
      }),
  };
}
