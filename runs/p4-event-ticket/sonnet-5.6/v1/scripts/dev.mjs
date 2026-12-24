import { spawn } from 'node:child_process';

const apiChild = spawn(process.execPath, ['mock-api/server.ts'], {
  stdio: 'inherit',
  env: process.env,
});

const webChild = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['next', 'dev'],
  {
    stdio: 'inherit',
    env: process.env,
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
