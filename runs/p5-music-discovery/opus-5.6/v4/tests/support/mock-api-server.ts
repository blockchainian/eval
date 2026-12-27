import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const HEALTH_TIMEOUT_MS = 10_000;

/** A real mock API process that the current test file owns. */
export interface MockApiServer {
  fetchJson: <Payload>(apiPath: string) => Promise<Payload>;
}

/** Runs one API process for the test file, points the app at it and resets it before each test. */
export function setupMockApiServer(): MockApiServer {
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

    if (apiProcess) {
      await stopProcess(apiProcess);
    }
  });

  return {
    async fetchJson<Payload>(apiPath: string) {
      const response = await fetch(`${baseUrl}${apiPath}`);

      return (await response.json()) as Payload;
    },
  };
}

export function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const portProbe = net.createServer();
    portProbe.on('error', reject);
    portProbe.listen(0, '127.0.0.1', () => {
      const { port } = portProbe.address() as net.AddressInfo;
      portProbe.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl: string): Promise<void> {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

async function stopProcess(apiProcess: ChildProcess): Promise<void> {
  if (apiProcess.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    apiProcess.once('exit', () => resolve());
    apiProcess.kill('SIGTERM');
  });
}
