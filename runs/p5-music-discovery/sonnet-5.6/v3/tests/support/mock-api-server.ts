import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const SERVER_SCRIPT = path.resolve(__dirname, '../../mock-api/server.ts');
const SERVER_RUNNER = path.resolve(__dirname, 'serve-mock-api.mjs');

/**
 * Runs a real mock API process for the calling test file and resets its state
 * before every test.
 */
export function useMockApiServer(): void {
  let apiProcess: ChildProcess;
  let baseUrl: string;

  beforeAll(async () => {
    // Port 0 lets the OS pick, so parallel test files never collide.
    apiProcess = spawn(
      process.execPath,
      [SERVER_RUNNER, SERVER_SCRIPT],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    baseUrl = await readListeningUrl(apiProcess);
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  });

  beforeEach(async () => {
    await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  });

  afterAll(() => {
    apiProcess.kill('SIGTERM');
  });
}

function readListeningUrl(apiProcess: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    apiProcess.once('error', reject);
    apiProcess.once('exit', (exitCode) => {
      reject(new Error(`Mock API exited early with code ${exitCode}`));
    });
    apiProcess.stdout?.once('data', (chunk: Buffer) => {
      resolve(chunk.toString().trim());
    });
  });
}
