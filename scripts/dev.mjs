import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const commands = [
  ['API', resolve(projectRoot, 'node_modules/tsx/dist/cli.mjs'), ['watch', 'server/index.ts']],
  ['Website', resolve(projectRoot, 'node_modules/vite/bin/vite.js'), []],
];
const children = [];
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = exitCode;
}

for (const [name, executable, args] of commands) {
  const child = spawn(process.execPath, [executable, ...args], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  });
  children.push(child);
  child.on('error', error => {
    console.error(`${name} could not start:`, error);
    stop(1);
  });
  child.on('exit', code => {
    if (!stopping) {
      console.error(`${name} stopped${code === null ? '' : ` (${code})`}.`);
      stop(code || 1);
    }
  });
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
