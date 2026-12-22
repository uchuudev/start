/**
 * Fails when private data is about to reach this public repository: scans the files git would
 * publish and the commits (messages and added lines) that are not on origin/main yet. Part of
 * `bun run check`; with `--hook` it is the Claude Code hook that runs it before a `git push`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { findPrivateData } from './private-data';

const root = path.resolve(import.meta.dirname, '..');
const isHook = process.argv.includes('--hook');

const git = (...args: string[]): string | undefined => {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe', maxBuffer: 256 * 1024 * 1024 });
  } catch {
    return undefined;
  }
};

if (isHook) {
  const input = JSON.parse(readFileSync(0, 'utf8')) as { tool_input?: { command?: string } };
  if (!/\bgit\b[\s\S]*\bpush\b/.test(input.tool_input?.command ?? '')) {
    process.exit(0);
  }
}

// The lockfile is generated; the notes in .endfield belong to the project Bot, which pushes them itself.
const skipped = (file: string): boolean => file === 'bun.lock' || file.startsWith('.endfield/');
const problems = new Set<string>();

const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard');
if (files === undefined) {
  if (process.env.CI) {
    throw new Error('Not a git checkout');
  }
  console.warn('check-private: skipped, not a git checkout');
  process.exit(0);
}

for (const file of files.split('\0').filter((name) => name && !skipped(name))) {
  let text: string;
  try {
    text = readFileSync(path.join(root, file), 'utf8');
  } catch {
    continue; // Deleted in the working tree.
  }
  if (!text.includes('\0')) {
    text.split('\n').forEach((line, index) => {
      findPrivateData(line).forEach((kind) => problems.add(`${file}:${index + 1}: ${kind}`));
    });
  }
}

// Something added in one commit and removed in the next would still be public. CI has no origin/main here.
let commit = '';
let file: string | undefined;
for (const line of (git('log', '-p', '--no-color', '--no-ext-diff', '--format=commit %h%n%B', 'origin/main..HEAD') ?? '').split('\n')) {
  if (/^commit [0-9a-f]{7,}$/.test(line)) {
    commit = line.slice(7);
    file = undefined;
  } else if (line.startsWith('diff --git ')) {
    file = line.split(' b/').at(-1);
  } else if (file === undefined || (line.startsWith('+') && !skipped(file))) {
    findPrivateData(line).forEach((kind) => problems.add(`commit ${commit}, ${file ?? 'message'}: ${kind}`));
  }
}

if (problems.size) {
  console.error(`Private data must not reach this public repository (use example.com placeholders):\n${[...problems].join('\n')}`);
  // 2 makes Claude Code block the push and read the message.
  process.exit(isHook ? 2 : 1);
}
