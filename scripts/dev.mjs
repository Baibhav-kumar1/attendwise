import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['--no-warnings', 'server/index.mjs'], {
  stdio: 'inherit',
  env: process.env,
});

const viteBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const client = spawn(viteBin, ['vite'], {
  stdio: 'inherit',
  env: process.env,
});

function shutdown(code = 0) {
  if (!server.killed) server.kill('SIGTERM');
  if (!client.killed) client.kill('SIGTERM');
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

server.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

client.on('exit', (code) => {
  shutdown(code ?? 0);
});
