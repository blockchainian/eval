import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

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
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) {
        return;
      }
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

// Call at the top of a suite: runs the real mock API and resets its state before each test.
export function useMockApi() {
  let apiProcess: ChildProcess | null = null;

  beforeAll(async () => {
    const port = await findAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;

    apiProcess = spawn(process.execPath, [path.resolve(__dirname, '../../mock-api/server.ts')], {
      env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
      stdio: 'ignore',
    });

    await waitForHealth(baseUrl);
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  });

  beforeEach(async () => {
    await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, { method: 'POST' });
  });

  afterAll(() => {
    apiProcess?.kill('SIGTERM');
  });
}
