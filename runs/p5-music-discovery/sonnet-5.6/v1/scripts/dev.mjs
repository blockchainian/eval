import { spawn } from 'node:child_process';

const apiChild = spawn(process.execPath, ['mock-api/server.ts'], {
  stdio: 'inherit',
  env: process.env,
});

const appChild = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['expo', 'start'],
  {
    stdio: 'inherit',
    env: process.env,
  },
);

function shutdown(signal) {
  apiChild.kill(signal);
  appChild.kill(signal);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

appChild.on('exit', (code) => {
  apiChild.kill('SIGTERM');
  process.exit(code ?? 0);
});

apiChild.on('exit', (code) => {
  if (code && code !== 0) {
    appChild.kill('SIGTERM');
    process.exit(code);
  }
});
