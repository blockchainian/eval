import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

export interface MockApiHandle {
  baseUrl: string;
  resetState: () => Promise<void>;
  stopServer: () => Promise<void>;
}

function allocateEphemeralPort(): Promise<number> {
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

async function waitForMockApiHealth(
  baseUrl: string,
  timeoutMs = 5000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Server is still booting.
    }

    await new Promise((resolve) => setTimeout(resolve, 40));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

export async function startLocalMockApi(): Promise<MockApiHandle> {
  const port = await allocateEphemeralPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverScript = path.resolve(__dirname, '../mock-api/server.ts');

  const apiProcess: ChildProcess = spawn(process.execPath, [serverScript], {
    env: {
      ...process.env,
      MOCK_API_HOST: '127.0.0.1',
      MOCK_API_PORT: String(port),
    },
    stdio: 'ignore',
  });

  await waitForMockApiHealth(baseUrl);

  return {
    baseUrl,
    async resetState() {
      const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
      if (!response.ok) {
        throw new Error(`Failed to reset mock API state: ${response.status}`);
      }
    },
    async stopServer() {
      if (apiProcess.exitCode !== null) {
        return;
      }

      await new Promise<void>((resolve) => {
        apiProcess.once('exit', () => resolve());
        apiProcess.kill('SIGTERM');
      });
    },
  };
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export async function renderWithProviders(
  element: ReactElement,
  queryClient: QueryClient = createTestQueryClient(),
) {
  const rendered = await render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </SafeAreaProvider>,
  );

  return {
    ...rendered,
    queryClient,
  };
}
