import { spawn } from 'node:child_process';
import net from 'node:net';

function parsePortArg(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === '--port' || arg === '-p') && argv[i + 1]) {
      return argv[i + 1];
    }
    if (arg.startsWith('--port=')) {
      return arg.slice('--port='.length);
    }
  }
  return process.env.PORT ?? '3000';
}

function findFreePort(host) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, host, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to allocate mock API port')));
        return;
      }
      const { port } = address;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForMockApi(healthUrl, apiChild, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (apiChild.exitCode !== null) {
      throw new Error(`Mock API exited early with code ${apiChild.exitCode}`);
    }
    try {
      const response = await fetch(healthUrl);
      if (response.ok) {
        return;
      }
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for mock API at ${healthUrl}`);
}

const webPort = parsePortArg(process.argv.slice(2));
const apiHost = process.env.MOCK_API_HOST ?? '127.0.0.1';
const apiPort = process.env.MOCK_API_PORT
  ? Number(process.env.MOCK_API_PORT)
  : await findFreePort(apiHost);
const apiUrl = process.env.MOCK_API_URL ?? `http://${apiHost}:${apiPort}`;

const sharedEnv = {
  ...process.env,
  PORT: String(webPort),
  MOCK_API_HOST: apiHost,
  MOCK_API_PORT: String(apiPort),
  MOCK_API_URL: apiUrl,
};

let webChild = null;
let shuttingDown = false;

const apiChild = spawn(process.execPath, ['mock-api/server.ts'], {
  stdio: 'inherit',
  env: sharedEnv,
});

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  if (webChild && webChild.exitCode === null) {
    webChild.kill(signal);
  }
  if (apiChild.exitCode === null) {
    apiChild.kill(signal);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

apiChild.on('exit', (code) => {
  if (shuttingDown) {
    return;
  }
  if (webChild && webChild.exitCode === null) {
    webChild.kill('SIGTERM');
  }
  process.exit(code && code !== 0 ? code : 1);
});

try {
  await waitForMockApi(`http://${apiHost}:${apiPort}/api/health`, apiChild);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  shutdown('SIGTERM');
  process.exit(1);
}

if (shuttingDown) {
  process.exit(0);
}

webChild = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['next', 'dev', '-H', '127.0.0.1', '-p', String(webPort)],
  {
    stdio: 'inherit',
    env: sharedEnv,
  },
);

webChild.on('exit', (code) => {
  if (!shuttingDown && apiChild.exitCode === null) {
    apiChild.kill('SIGTERM');
  }
  process.exit(code ?? 0);
});
