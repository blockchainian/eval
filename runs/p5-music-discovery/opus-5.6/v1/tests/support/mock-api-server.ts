import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const HEALTH_TIMEOUT_MS = 5000;

export interface MockApiServer {
  baseUrl: string;
  reset: () => Promise<void>;
  readJson: <Payload>(apiPath: string) => Promise<Payload>;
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
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

function stopProcess(serverProcess: ChildProcess): Promise<void> {
  if (serverProcess.exitCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    serverProcess.once('exit', () => resolve());
    serverProcess.kill('SIGTERM');
  });
}

/** Starts the real mock API on a free port and points the app's client at it. */
export async function startMockApiServer(): Promise<MockApiServer> {
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProcess = spawn(process.execPath, [SERVER_SCRIPT], {
    env: {
      ...process.env,
      MOCK_API_HOST: '127.0.0.1',
      MOCK_API_PORT: String(port),
    },
    stdio: 'ignore',
  });

  await waitForHealth(baseUrl);
  process.env.EXPO_PUBLIC_API_URL = baseUrl;

  return {
    baseUrl,
    reset: async () => {
      await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    },
    readJson: async <Payload>(apiPath: string) => {
      const response = await fetch(`${baseUrl}${apiPath}`);
      return (await response.json()) as Payload;
    },
    stop: async () => {
      delete process.env.EXPO_PUBLIC_API_URL;
      await stopProcess(serverProcess);
    },
  };
}
