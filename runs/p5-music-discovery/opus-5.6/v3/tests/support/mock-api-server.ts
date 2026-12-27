import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import net, { type AddressInfo } from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const STARTUP_TIMEOUT_MS = 5000;

/** Runs the real mock API for the current suite and resets it before each test. */
export function useMockApiServer(): void {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  let apiProcess: ChildProcess | null = null;
  let baseUrl = '';

  beforeAll(async () => {
    const port = await findAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;
    apiProcess = spawn(process.execPath, [SERVER_SCRIPT], {
      env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
      stdio: 'ignore',
    });
    await waitForHealth(baseUrl);
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
    await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (apiProcess && apiProcess.exitCode === null) {
      const processExit = once(apiProcess, 'exit');
      apiProcess.kill('SIGTERM');
      await processExit;
    }
  });
}

/** Points the app at a closed port until the next test starts. */
export function disconnectMockApi(): void {
  process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
}

async function findAvailablePort(): Promise<number> {
  const portProbe = net.createServer();
  portProbe.listen(0, '127.0.0.1');
  await once(portProbe, 'listening');
  const { port } = portProbe.address() as AddressInfo;
  portProbe.close();
  await once(portProbe, 'close');
  return port;
}

async function waitForHealth(baseUrl: string): Promise<void> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const isHealthy = await fetch(`${baseUrl}/api/health`).then(
      (response) => response.ok,
      () => false,
    );
    if (isHealthy) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}
