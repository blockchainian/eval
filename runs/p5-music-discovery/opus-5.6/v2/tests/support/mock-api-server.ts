import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const HEALTH_TIMEOUT_MS = 20_000;
const HEALTH_POLL_INTERVAL_MS = 50;

export interface MockApiServer {
  /** Restores the initial server state and reconnects the app. */
  reset: () => Promise<void>;
  /** Points the app at an unused port so its requests fail. */
  disconnect: () => Promise<void>;
  reconnect: () => void;
  stop: () => Promise<void>;
}

/** Runs the real mock API on a free port and points the app's API client at it. */
export async function startMockApiServer(): Promise<MockApiServer> {
  const serverPort = await findAvailablePort();
  const serverUrl = `http://127.0.0.1:${serverPort}`;
  const serverScript = path.resolve(__dirname, '../../mock-api/server.ts');
  const serverProcess = spawn(process.execPath, [serverScript], {
    env: {
      ...process.env,
      MOCK_API_HOST: '127.0.0.1',
      MOCK_API_PORT: String(serverPort),
    },
    stdio: 'ignore',
  });

  try {
    await waitForHealth(serverUrl);
  } catch (error) {
    await stopServerProcess(serverProcess);
    throw error;
  }

  const reconnect = () => {
    process.env.EXPO_PUBLIC_API_URL = serverUrl;
  };
  reconnect();

  return {
    reset: async () => {
      reconnect();
      const response = await fetch(`${serverUrl}/api/reset`, { method: 'POST' });

      if (!response.ok) {
        throw new Error(`Mock API reset failed with status ${response.status}`);
      }
    },
    disconnect: async () => {
      const unusedPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${unusedPort}`;
    },
    reconnect,
    stop: () => stopServerProcess(serverProcess),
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

async function waitForHealth(serverUrl: string): Promise<void> {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${serverUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_INTERVAL_MS));
  }

  throw new Error(`Mock API server did not become healthy at ${serverUrl}`);
}

async function stopServerProcess(serverProcess: ChildProcess): Promise<void> {
  if (serverProcess.exitCode !== null || serverProcess.signalCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    serverProcess.once('exit', () => resolve());
    serverProcess.kill('SIGTERM');
  });
}
