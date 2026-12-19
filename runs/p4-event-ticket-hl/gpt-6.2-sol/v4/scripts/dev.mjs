import { spawn } from 'node:child_process';

const macOS = process.platform === 'darwin';
// Polling allows the development server to run without macOS file event streams.
const bundler = macOS ? ['--webpack'] : [];
const webEnv = macOS ? { ...process.env, WATCHPACK_POLLING: 'true' } : process.env;

const apiChild = spawn(process.execPath, ['mock-api/server.ts'], {
  stdio: 'inherit',
  env: process.env,
});

const webChild = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['next', 'dev', ...bundler],
  {
    stdio: 'inherit',
    env: webEnv,
  },
);

function shutdown(signal) {
  apiChild.kill(signal);
  webChild.kill(signal);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

webChild.on('exit', (code) => {
  apiChild.kill('SIGTERM');
  process.exit(code ?? 0);
});

apiChild.on('exit', (code) => {
  if (code && code !== 0) {
    webChild.kill('SIGTERM');
    process.exit(code);
  }
});
