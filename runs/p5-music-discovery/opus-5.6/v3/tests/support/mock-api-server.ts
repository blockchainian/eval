import { spawn, type ChildProcess } from 'node:child_process';
import net, { type AddressInfo } from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const HOST = '127.0.0.1';
const HEALTH_TIMEOUT_MS = 10_000;
const HEALTH_POLL_INTERVAL_MS = 25;

let serverProcess: ChildProcess | null = null;
let serverUrl = '';

function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const portProbe = net.createServer();
    portProbe.once('error', reject);
    portProbe.listen(0, HOST, () => {
      const { port } = portProbe.address() as AddressInfo;
      portProbe.close(() => {
        resolve(port);
      });
    });
  });
}

async function waitForHealth(): Promise<void> {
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

async function startServer(): Promise<void> {
  const port = await findAvailablePort();
  serverUrl = `http://${HOST}:${port}`;
  serverProcess = spawn(process.execPath, [SERVER_SCRIPT], {
    env: { ...process.env, MOCK_API_HOST: HOST, MOCK_API_PORT: String(port) },
    stdio: 'ignore',
  });

  await waitForHealth();
}

async function stopServer(): Promise<void> {
  const processToStop = serverProcess;
  serverProcess = null;
  if (!processToStop || processToStop.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    processToStop.once('exit', () => {
      resolve();
    });
    processToStop.kill('SIGTERM');
  });
}

/** Runs the real mock API for a test file and resets its state before each test. */
export function setUpMockApi(): void {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(startServer);

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = serverUrl;
    await fetch(`${serverUrl}/api/reset`, { method: 'POST' });
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    await stopServer();
  });
}

/** Reads state straight from the server, bypassing the app. */
export async function readServerState<Payload>(
  apiPath: string,
): Promise<Payload> {
  const response = await fetch(`${serverUrl}${apiPath}`);
  return (await response.json()) as Payload;
}

/** Points the app at a closed port so its requests really fail. */
export async function disconnectApi(): Promise<void> {
  const closedPort = await findAvailablePort();
  process.env.EXPO_PUBLIC_API_URL = `http://${HOST}:${closedPort}`;
}

export function reconnectApi(): void {
  process.env.EXPO_PUBLIC_API_URL = serverUrl;
}

/** Points the app at a socket that accepts requests but never answers them. */
export async function stallApi(): Promise<{ close: () => Promise<void> }> {
  const openSockets = new Set<net.Socket>();
  const stalledServer = net.createServer((socket) => {
    openSockets.add(socket);
    socket.on('error', () => {
      openSockets.delete(socket);
    });
  });
  await new Promise<void>((resolve) => {
    stalledServer.listen(0, HOST, resolve);
  });

  const { port } = stalledServer.address() as AddressInfo;
  process.env.EXPO_PUBLIC_API_URL = `http://${HOST}:${port}`;

  return {
    close: () =>
      new Promise((resolve) => {
        stalledServer.close(() => {
          resolve();
        });
        for (const socket of openSockets) {
          socket.destroy();
        }
      }),
  };
}
