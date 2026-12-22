import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type {
  ArtistProfileResponse,
  PlaybackState,
  SearchResponse,
} from '@/types/music';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');

export interface MockApiServer {
  baseUrl: string;
  reset: () => Promise<void>;
  readArtist: () => Promise<ArtistProfileResponse>;
  readPlayback: () => Promise<PlaybackState>;
  readSearch: (query: string) => Promise<SearchResponse>;
}

export function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Failed to allocate ephemeral port.'));
        return;
      }

      const { port } = address;
      probe.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }
        resolve(port);
      });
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

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

async function stopProcess(processToStop: ChildProcess): Promise<void> {
  if (processToStop.exitCode !== null) {
    return;
  }

  await new Promise<void>((resolve) => {
    processToStop.once('exit', () => resolve());
    processToStop.kill('SIGTERM');
  });
}

/**
 * Runs the real mock API on an ephemeral port for the calling test file,
 * points the app at it, and resets its state before every test.
 */
export function useMockApiServer(): MockApiServer {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  let apiProcess: ChildProcess | null = null;

  async function readJson<T>(pathWithQuery: string): Promise<T> {
    const response = await fetch(`${server.baseUrl}${pathWithQuery}`);
    if (!response.ok) {
      throw new Error(`GET ${pathWithQuery} failed: ${response.status}`);
    }
    return (await response.json()) as T;
  }

  const server: MockApiServer = {
    baseUrl: '',
    reset: async () => {
      await fetch(`${server.baseUrl}/api/reset`, { method: 'POST' });
    },
    readArtist: () => readJson('/api/artists/laufey'),
    readPlayback: () => readJson('/api/playback/state'),
    readSearch: (query) =>
      readJson(`/api/search?q=${encodeURIComponent(query)}`),
  };

  beforeAll(async () => {
    const port = await findAvailablePort();
    server.baseUrl = `http://127.0.0.1:${port}`;

    apiProcess = spawn(process.execPath, [SERVER_SCRIPT], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(server.baseUrl);
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = server.baseUrl;
    await server.reset();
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

  return server;
}
