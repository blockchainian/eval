import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const HEALTH_TIMEOUT_MS = 5000;
const HEALTH_POLL_MS = 25;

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
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

async function stopServer(serverProcess: ChildProcess): Promise<void> {
  if (serverProcess.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    serverProcess.once('exit', () => resolve());
    serverProcess.kill('SIGTERM');
  });
}

export interface MockApiServer {
  /** Points the app at a closed port, so its requests really fail. */
  disconnectApp: () => Promise<void>;
  reconnectApp: () => void;
  /** Read the server directly, bypassing the app's client and cache. */
  readArtist: () => Promise<ArtistProfileResponse>;
  readPlayback: () => Promise<PlaybackState>;
}

/** Runs the real mock API for the calling suite and resets it before each test. */
export function setUpMockApiServer(): MockApiServer {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  let serverProcess: ChildProcess | undefined;
  let baseUrl = '';

  async function readJson<TPayload>(pathname: string): Promise<TPayload> {
    const response = await fetch(`${baseUrl}${pathname}`);
    return (await response.json()) as TPayload;
  }

  function reconnectApp() {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  }

  beforeAll(async () => {
    const port = await findAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;

    serverProcess = spawn(process.execPath, [SERVER_SCRIPT], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(baseUrl);
  });

  beforeEach(async () => {
    reconnectApp();
    await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (serverProcess) {
      await stopServer(serverProcess);
    }
  });

  return {
    disconnectApp: async () => {
      const closedPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${closedPort}`;
    },
    reconnectApp,
    readArtist: () => readJson<ArtistProfileResponse>('/api/artists/laufey'),
    readPlayback: () => readJson<PlaybackState>('/api/playback/state'),
  };
}
