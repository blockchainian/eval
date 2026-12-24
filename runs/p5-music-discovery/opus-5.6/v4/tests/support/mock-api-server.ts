import { spawn } from 'node:child_process';
import path from 'node:path';
import net from 'node:net';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');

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

async function waitUntilHealthy(baseUrl: string) {
  const deadline = Date.now() + 5000;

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

export interface MockApiServer {
  reset: () => Promise<void>;
  getJson: <Payload>(apiPath: string) => Promise<Payload>;
  postJson: (apiPath: string, body: Record<string, unknown>) => Promise<void>;
  stop: () => Promise<void>;
}

/** Starts the real mock API on a free port and points the app's client at it. */
export async function startMockApiServer(): Promise<MockApiServer> {
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProcess = spawn(process.execPath, [SERVER_SCRIPT], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: String(port) },
    stdio: 'ignore',
  });

  await waitUntilHealthy(baseUrl);
  process.env.EXPO_PUBLIC_API_URL = baseUrl;

  async function postJson(apiPath: string, body: Record<string, unknown>) {
    const response = await fetch(`${baseUrl}${apiPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`POST ${apiPath} failed with status ${response.status}`);
    }
  }

  return {
    postJson,
    reset: () => postJson('/api/reset', {}),
    getJson: async <Payload>(apiPath: string) => {
      const response = await fetch(`${baseUrl}${apiPath}`);
      return (await response.json()) as Payload;
    },
    stop: () =>
      new Promise((resolve) => {
        serverProcess.once('exit', () => resolve());
        serverProcess.kill('SIGTERM');
      }),
  };
}
