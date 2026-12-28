import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

let temporary: string;
beforeEach(() => {
  temporary = mkdtempSync(path.join(tmpdir(), 'start-sample-test-'));
});
afterEach(() => rmSync(temporary, { recursive: true, force: true }));

/** Runs `setup` and two plugins in a process of their own until they are ready, then ends it with `signal` or, without one, normally. */
const runPlugin = async (signal?: NodeJS.Signals, setup = ''): Promise<{ during: number; after: number; code: unknown }> => {
  const script = `import { sampleApiPlugin } from './api'; sampleApiPlugin(); ${setup}; sampleApiPlugin(); console.log('ready'); process.stdin.once('data', () => process.exit(0));`;
  const child = spawn('bun', ['-e', script], { cwd: import.meta.dirname, env: { ...process.env, TMPDIR: temporary }, stdio: ['pipe', 'pipe', 'inherit'] });
  const ended = new Promise((resolve) => child.once('close', resolve));
  await new Promise((resolve) => child.stdout.once('data', resolve));
  const count = (): number => readdirSync(temporary).filter((name) => name.startsWith('start-sample-')).length;
  const during = count();
  if (signal) {
    child.kill(signal);
  } else {
    child.stdin.write('stop');
  }
  const code = await ended;
  return { during, after: count(), code };
};

it.each([
  [undefined, 0],
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129]
] as const)('removes its temporary directories when the process ends (%s)', async (signal, code) => {
  expect(await runPlugin(signal)).toEqual({ during: 2, after: 0, code });
}, 20_000);

it('lets Vite or Playwright finish shutting down first', async () => {
  const shutDown = `process.once('SIGTERM', () => setTimeout(() => process.exit(7), 50))`;
  expect(await runPlugin('SIGTERM', shutDown)).toEqual({ during: 2, after: 0, code: 7 });
}, 20_000);

it('removes the directory, and stops listening, when the server closes', async () => {
  const restart = `for (let i = 0; i < 20; i += 1) { sampleApiPlugin().closeBundle(); }
    if (process.listenerCount('SIGINT') !== 1 || process.listenerCount('exit') !== 1) { process.exit(9); }`;
  expect(await runPlugin(undefined, restart)).toEqual({ during: 2, after: 0, code: 0 });
}, 20_000);
