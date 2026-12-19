import { spawn } from 'node:child_process';

const production = process.argv.includes('--production');
const apiChild = spawn(process.execPath, ['mock-api/server.ts'], {
  stdio: 'inherit',
  env: process.env,
});

const webChild = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', ...(production ? ['start'] : ['dev', '--webpack'])],
  {
    stdio: 'inherit',
    env: production ? process.env : { ...process.env, WATCHPACK_POLLING: process.env.WATCHPACK_POLLING ?? 'true' },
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
