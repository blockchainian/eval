import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type {
  ArtistProfileResponse,
  PlaybackState,
  SearchFilterKey,
  SearchResponse,
} from '@/types/music';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const STARTUP_TIMEOUT_MS = 5000;
const HEALTH_CHECK_INTERVAL_MS = 25;

function findClosedPort(): Promise<number> {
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
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, HEALTH_CHECK_INTERVAL_MS));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    server.once('exit', () => resolve());
    server.kill('SIGTERM');
  });
}

export interface MockApi {
  /** Makes every later app request fail until `reconnectApp` or the next test. */
  disconnectApp: () => Promise<void>;
  reconnectApp: () => void;
  readArtist: () => Promise<ArtistProfileResponse>;
  readPlayback: () => Promise<PlaybackState>;
  readSearch: (query: string, filter?: SearchFilterKey) => Promise<SearchResponse>;
}

/** Runs the real mock API for the calling test file and resets its state before each test. */
export function setUpMockApi(): MockApi {
  const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;
  let server: ChildProcess | undefined;
  let baseUrl = '';

  async function readJson<TResponse>(pathWithQuery: string): Promise<TResponse> {
    const response = await fetch(`${baseUrl}${pathWithQuery}`);
    return (await response.json()) as TResponse;
  }

  function reconnectApp() {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  }

  beforeAll(async () => {
    const port = await findClosedPort();
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [SERVER_SCRIPT], {
      env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
      stdio: 'ignore',
    });

    await waitForHealth(baseUrl);
  });

  beforeEach(async () => {
    reconnectApp();
    await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (originalApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
    }

    if (server) {
      await stopServer(server);
    }
  });

  return {
    disconnectApp: async () => {
      const closedPort = await findClosedPort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${closedPort}`;
    },
    reconnectApp,
    readArtist: () => readJson('/api/artists/laufey'),
    readPlayback: () => readJson('/api/playback/state'),
    readSearch: (query, filter = 'all') =>
      readJson(`/api/search?q=${encodeURIComponent(query)}&filter=${filter}`),
  };
}
