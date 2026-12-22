import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const HEALTH_TIMEOUT_MS = 5000;

export interface RecordedRequest {
  method: string;
  path: string;
  query: string;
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

/** Runs the real mock API as a child process and points the app at it. */
export class MockApiServer {
  private serverProcess: ChildProcess | null = null;
  private baseUrl = '';
  private readonly previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  async start(): Promise<void> {
    const port = await findAvailablePort();
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.serverProcess = spawn(process.execPath, [SERVER_SCRIPT], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(this.baseUrl);
    this.connectApp();
  }

  async stop(): Promise<void> {
    if (this.previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = this.previousApiUrl;
    }

    const serverProcess = this.serverProcess;
    this.serverProcess = null;
    if (serverProcess && serverProcess.exitCode === null) {
      await new Promise<void>((resolve) => {
        serverProcess.once('exit', () => resolve());
        serverProcess.kill('SIGTERM');
      });
    }
  }

  /** Restores the fixture state and the app's connection to this server. */
  async reset(): Promise<void> {
    this.connectApp();
    await fetch(`${this.baseUrl}/api/reset`, { method: 'POST' });
  }

  connectApp(): void {
    process.env.EXPO_PUBLIC_API_URL = this.baseUrl;
  }

  /** Points the app at a port where nothing listens, so requests fail. */
  async disconnectApp(): Promise<void> {
    const unusedPort = await findAvailablePort();
    process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${unusedPort}`;
  }

  async readJson<Payload>(apiPath: string): Promise<Payload> {
    const response = await fetch(`${this.baseUrl}${apiPath}`);
    return (await response.json()) as Payload;
  }

  async readRequests(): Promise<RecordedRequest[]> {
    const { requests } = await this.readJson<{ requests: RecordedRequest[] }>(
      '/api/telemetry',
    );
    return requests;
  }
}
