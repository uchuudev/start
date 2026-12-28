import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Made up, and joined at run time, so this file passes the check it tests.
const secret = ['someone', '@mail.test'].join('');

const settings = JSON.parse(readFileSync(path.join(import.meta.dirname, '../.claude/settings.json'), 'utf8')) as {
  hooks: { PreToolUse: Array<{ hooks: Array<{ command: string }> }> };
};
const claudeHook = settings.hooks.PreToolUse[0].hooks[0].command;

let directory: string;
let work: string;

const env = (extra: Record<string, string> = {}): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH,
  HOME: directory,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'A',
  GIT_AUTHOR_EMAIL: 'a@example.com',
  GIT_COMMITTER_NAME: 'A',
  GIT_COMMITTER_EMAIL: 'a@example.com',
  CLAUDE_PROJECT_DIR: work,
  ...extra
});

const shell = (command: string, { cwd = work, input = '', extra = {} }: { cwd?: string; input?: string; extra?: Record<string, string> } = {}) => {
  const { status, stdout, stderr } = spawnSync('sh', ['-c', command], { cwd, input, encoding: 'utf8', env: env(extra) });
  return { status, output: stdout + stderr };
};

const run = (command: string, cwd = work): string => {
  const { status, output } = shell(command, { cwd });
  expect(status, `${command}\n${output}`).toBe(0);
  return output.trim();
};

/** Runs a command as Claude Code does: first the hook in .claude/settings.json, then the command unless that blocks it. */
const claude = (command: string) => {
  const hook = shell(claudeHook, { input: JSON.stringify({ tool_input: { command } }) });
  return hook.status === 2 ? hook : shell(command);
};

const onRemote = (ref: string): string => shell(`git rev-parse -q --verify ${ref}`, { cwd: path.join(directory, 'remote.git') }).output.trim();
const head = (ref = 'HEAD'): string => run(`git rev-parse ${ref}`);

const expectStopped = (result: { status: number | null; output: string }, reason: string | RegExp): void => {
  expect(result.output).toMatch(reason);
  expect(result.status).not.toBe(0);
  expect(result.output).not.toContain(secret);
};

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'start-check-private-'));
  work = path.join(directory, 'work');
  mkdirSync(work);
  run('git init -q --bare -b main remote.git', directory);
  run('git init -q -b main && git remote add origin ../remote.git && echo one > notes.txt && git add . && git commit -qm "Without the scripts" && git branch old');
  for (const file of ['check-private.ts', 'private-data.ts']) {
    cpSync(path.join(import.meta.dirname, file), path.join(work, 'scripts', file));
  }
  run('git add . && git commit -qm Start && git push -q origin main && git switch -qc topic');
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

describe('pushing', { timeout: 60_000 }, () => {
  it('scans a commit message written by the same command', () => {
    expectStopped(claude(`git commit -q --allow-empty -m "Ask ${secret}" && git push origin topic`), 'message: email address');
    expect(onRemote('topic')).toBe('');
  });

  it('scans a file written by the same command', () => {
    expectStopped(claude(`echo ${secret} > new.txt && git add . && git commit -qm New && git push origin topic`), 'new.txt: email address');
    expect(onRemote('topic')).toBe('');
  });

  it('scans a branch that is not checked out', () => {
    run(`git switch -qc other && git commit -q --allow-empty -m "Ask ${secret}" && git switch -q topic`);
    expectStopped(claude('git push origin other'), 'message: email address');
    expect(onRemote('other')).toBe('');
  });

  it('scans while a branch without the scripts is checked out', () => {
    expectStopped(claude(`git switch -q old && git commit -q --allow-empty -m "Ask ${secret}" && git push origin old`), 'message: email address');
    expect(onRemote('old')).toBe('');
  });

  it('scans what a commit adds even if a later one removes it', () => {
    run(`git switch -qc other && echo ${secret} > a.txt && git add . && git commit -qm Add && git rm -q a.txt && git commit -qm Remove && git switch -q topic`);
    expectStopped(claude('git push origin other'), 'a.txt: email address');
  });

  it('scans what a merge commit itself adds', () => {
    run('git switch -qc side && git commit -q --allow-empty -m Side && git switch -qc other main && git commit -q --allow-empty -m Other');
    run(`git merge -q --no-ff --no-commit side && echo ${secret} > merged.txt && git add . && git commit -qm Merge && git switch -q topic`);
    expectStopped(claude('git push origin other'), 'merged.txt: email address');
  });

  it('scans a file that .gitattributes marks as binary', () => {
    run(`git switch -qc other && echo '*.txt binary' > .gitattributes && echo ${secret} > a.txt && git add . && git commit -qm Add`);
    // Pushed while checked out, because git reads .gitattributes from the working tree.
    expectStopped(claude('git push origin other'), 'a.txt: email address');
  });

  it('scans files when git is set to take paths literally', () => {
    run(`git switch -qc other && echo ${secret} > a.txt && git add . && git commit -qm Add && git switch -q topic`);
    expectStopped(claude('git --literal-pathspecs push origin other'), 'a.txt: email address');
  });

  it('scans with the version on origin/main, not a draft in another worktree', () => {
    run('git worktree add -q ../draft -b draft main && echo "export const findPrivateData = () => [];" > ../draft/scripts/private-data.ts');
    run(`echo '{"tool_input":{"command":"ls"}}' | bun scripts/check-private.ts --hook`, path.join(directory, 'draft'));
    expectStopped(shell(`git commit -q --allow-empty -m "Ask ${secret}" && git push origin topic`), 'message: email address');
  });

  it('makes the installed hook executable again', () => {
    claude('ls');
    run('chmod -x .git/hooks/pre-push');
    expectStopped(claude(`git commit -q --allow-empty -m "Ask ${secret}" && git push origin topic`), 'message: email address');
  });

  it('allows a commit message about the hook settings', () => {
    const result = claude('git commit -q --allow-empty -m "Explain core.hooksPath" && git push origin topic');
    expect(result.status, result.output).toBe(0);
    expect(onRemote('topic')).toBe(head());
  });

  it('reads a push whose source contains spaces', () => {
    run(`git commit -q --allow-empty -m "Fine two words" && git commit -q --allow-empty -m "Allow 0 ${secret}"`);
    expectStopped(claude("git push origin ':/Allow 0:refs/heads/other'"), 'message: email address');
    expect(onRemote('other')).toBe('');
    const result = claude("git push origin ':/Fine two words:refs/heads/fine'");
    expect(result.status, result.output).toBe(0);
    expect(onRemote('fine')).toBe(head('HEAD~1'));
  });

  it('scans the message of a tag', () => {
    expectStopped(claude(`git tag -a v1 -m "Ask ${secret}" && git push origin v1`), 'refs/tags/v1, message: email address');
    expect(onRemote('v1')).toBe('');
  });

  it('ignores commits and files that are not being pushed', () => {
    run(`git commit -q --allow-empty -m "Ask ${secret}" && git switch -qc other main && git commit -q --allow-empty -m Fine && echo ${secret} > draft.txt`);
    const result = claude('git push origin other');
    expect(result.status, result.output).toBe(0);
    expect(onRemote('other')).toBe(head('other'));
  });

  it('ignores commits the remote already has, also when they are merged in', () => {
    run(`git switch -q main && echo ${secret} > old.txt && git add . && git commit -qm Old && git push -q origin main`);
    run('git switch -q topic && git commit -q --allow-empty -m Topic && git merge -q --no-edit main');
    const result = claude('git push origin topic');
    expect(result.status, result.output).toBe(0);
    expect(onRemote('topic')).toBe(head());
  });

  it('stops when it cannot tell which commits the remote has', () => {
    run('git update-ref -d refs/remotes/origin/main && git commit -q --allow-empty -m Fine');
    expectStopped(claude('git push origin topic'), /can't tell which commits/);
    expect(onRemote('topic')).toBe('');
  });

  it('keeps the error short when the push names an address', () => {
    run('git commit -q --allow-empty -m Fine');
    claude('ls');
    const result = shell('git push "file://$PWD/../remote.git" topic');
    expectStopped(result, /can't tell which commits/);
    expect(result.output.split('\n').find((line) => line.startsWith('check-private:'))).not.toContain('remote.git');
    expect(onRemote('topic')).toBe('');
  });

  it('stops when git would not run the check', () => {
    run('git commit -q --allow-empty -m Fine');
    expectStopped(claude('git push --no-verify origin topic'), '--no-verify');
    expectStopped(claude('git push \\\n  --no-verify origin topic'), '--no-verify');
    expectStopped(claude('git -c core.hooksPath=/dev/null push origin topic'), 'core.hooksPath');
    run('git config core.hooksPath elsewhere');
    expectStopped(claude('git push origin topic'), 'core.hooksPath is set');
    expect(onRemote('topic')).toBe('');
  });

  it('keeps a pre-push hook that is already there', () => {
    const hook = path.join(work, '.git/hooks/pre-push');
    mkdirSync(path.dirname(hook), { recursive: true });
    writeFileSync(hook, '#!/bin/sh\n');
    expectStopped(claude('git push origin topic'), 'another pre-push hook');
    expect(readFileSync(hook, 'utf8')).toBe('#!/bin/sh\n');
  });
});

describe('bun run check', { timeout: 60_000 }, () => {
  const check = (extra: Record<string, string> = {}) => shell('bun scripts/check-private.ts', { extra });

  it('scans the files of a deploy build, which has no commits and no origin/main', () => {
    run('rm -rf .git && git init -q && git add -f .');
    const clean = check({ CI: 'true' });
    expect(clean.status, clean.output).toBe(0);
    expect(clean.output).toContain('scanned the files only');
    writeFileSync(path.join(work, 'new.txt'), secret);
    expectStopped(check({ CI: 'true' }), 'new.txt:1: email address');
  });

  it('says in CI that it scanned the files only when origin/main is missing', () => {
    run('git update-ref -d refs/remotes/origin/main');
    const result = check({ CI: 'true' });
    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain('scanned the files only');
  });

  it('fails elsewhere when origin/main is missing', () => {
    run('git update-ref -d refs/remotes/origin/main');
    expectStopped(check(), 'there is no origin/main');
  });
});
