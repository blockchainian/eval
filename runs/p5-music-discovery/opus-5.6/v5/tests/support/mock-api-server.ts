import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');

export interface MockApiServer {
  baseUrl: string;
  reset: () => Promise<void>;
  stop: () => Promise<void>;
}

/** Starts the real mock API on a free port and points the app's client at it. */
export async function startMockApiServer(): Promise<MockApiServer> {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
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
    stop: async () => {
      if (previousApiUrl === undefined) {
        delete process.env.EXPO_PUBLIC_API_URL;
      } else {
        process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
      }
      await stopProcess(serverProcess);
    },
  };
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
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

async function stopProcess(serverProcess: ChildProcess): Promise<void> {
  if (serverProcess.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    serverProcess.once('exit', () => resolve());
    serverProcess.kill('SIGTERM');
  });
}
