/**
 * Fails when private data is about to reach this public repository.
 *
 * - No flag (part of `bun run check`): scans the files git would publish and the commits that are not on origin/main.
 * - `--pre-push`: git's pre-push hook. Scans the commits being pushed, which git lists on standard input.
 * - `--hook`: the Claude Code hook before each shell command. Installs the pre-push hook, because only git knows
 *   what a command such as `git commit && git push` ends up pushing.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { findPrivateData } from './private-data';

const isPrePush = process.argv.includes('--pre-push');
// The installed pre-push hook runs from a copy in the git directory; git starts it in the right place.
const root = isPrePush ? process.cwd() : path.resolve(import.meta.dirname, '..');

const git = (args: string[], input = ''): string =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    input,
    stdio: 'pipe',
    maxBuffer: 1024 * 1024 * 1024,
    env: { ...process.env, GIT_NO_REPLACE_OBJECTS: '1', GIT_LITERAL_PATHSPECS: '0' }
  });

const succeeds = (...args: string[]): boolean => {
  try {
    git(args);
    return true;
  } catch {
    return false;
  }
};

// The lockfile is generated; the notes in .endfield belong to the project Bot, which pushes them itself.
const skipped = (file: string): boolean => file === 'bun.lock' || file.startsWith('.endfield/');
const notSkipped = [':(top)', ':(top,exclude)bun.lock', ':(top,exclude).endfield/'];

const problems = new Set<string>();
const scan = (where: string, text: string): void => findPrivateData(text).forEach((kind) => problems.add(`${where}: ${kind}`));

const scanFiles = (): void => {
  for (const file of git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0')) {
    if (!file || skipped(file)) {
      continue;
    }
    let text: string;
    try {
      text = readFileSync(path.join(root, file), 'utf8');
    } catch {
      continue; // Deleted in the working tree.
    }
    if (!text.includes('\0')) {
      text.split('\n').forEach((line, index) => scan(`${file}:${index + 1}`, line));
    }
  }
};

/** The findings in the lines each commit adds, one map per commit and parent. Keys include the line, to compare parents. */
const addedFindings = (commits: string[]): Map<string, Array<Map<string, string>>> => {
  const byCommit = new Map<string, Array<Map<string, string>>>();
  // Plumbing, so the user's diff settings don't change the output. --text: .gitattributes must not hide a file.
  const options = ['--stdin', '--root', '-r', '-m', '-p', '--unified=0', '--text', '--no-renames', '--no-ext-diff', '--no-textconv', '--no-color'];
  let findings = new Map<string, string>();
  let file = '';
  let lines: string[] = [];
  const endFile = (): void => {
    if (!lines.some((line) => line.includes('\0'))) {
      lines.forEach((line) => findPrivateData(line).forEach((kind) => findings.set(`${file}\n${line}\n${kind}`, `${file}: ${kind}`)));
    }
    lines = [];
  };
  // Every line of file content starts with +, - or a backslash, so it can't be taken for a header.
  for (const line of git(['diff-tree', ...options, '--', ...notSkipped], `${commits.join('\n')}\n`).split('\n')) {
    if (/^[0-9a-f]{40,64}$/.test(line)) {
      endFile();
      findings = new Map();
      byCommit.set(line, [...(byCommit.get(line) ?? []), findings]);
    } else if (line.startsWith('diff --git ')) {
      endFile();
      file = line.split(' b/').at(-1) ?? '';
    } else if (line.startsWith('+')) {
      lines.push(line.slice(1));
    }
  }
  endFile();
  return byCommit;
};

/** Every commit is scanned, not only the result: something added in one and removed in the next would still be public. */
const scanCommits = (range: string[]): void => {
  const parents = new Map(
    git(['rev-list', '--parents', ...range])
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split(' '))
      .map(([commit, ...rest]) => [commit, rest.length])
  );
  if (!parents.size) {
    return; // An empty list would make git log show HEAD.
  }
  const commits = [...parents.keys()];

  const messages = git(['log', '--stdin', '--no-walk', '-z', '--no-patch', '--no-show-signature', '--no-color', '--encoding=UTF-8', '--format=%H%n%B'], `${commits.join('\n')}\n`);
  for (const entry of messages.split('\0')) {
    scan(`commit ${entry.slice(0, 7)}, message`, entry.slice(entry.indexOf('\n') + 1));
  }

  for (const [commit, [first, ...others]] of addedFindings(commits)) {
    // A merge adds only what none of its parents has. A parent without differences is not listed.
    if (others.length + 1 < (parents.get(commit) ?? 0)) {
      continue;
    }
    for (const [key, finding] of first) {
      if (others.every((other) => other.has(key))) {
        problems.add(`commit ${commit.slice(0, 7)}, ${finding}`);
      }
    }
  }
};

const scanPush = (remote: string): void => {
  const known = git(['for-each-ref', '--format=%(objectname)', `refs/remotes/${remote}/`]).split('\n').filter(Boolean);
  const pushed: string[] = [];
  for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
    // The first field is the source as it was typed, which can contain spaces.
    const [local, remoteRef, current] = line.split(' ').slice(-3);
    if (/^0+$/.test(local)) {
      continue; // Deletes a branch.
    }
    // An annotated tag has a message of its own.
    let object = local;
    while (git(['cat-file', '-t', object]).trim() === 'tag') {
      const tag = git(['cat-file', 'tag', object]);
      scan(`${remoteRef}, message`, tag.slice(tag.indexOf('\n\n')));
      object = tag.slice('object '.length, tag.indexOf('\n'));
    }
    if (git(['cat-file', '-t', object]).trim() !== 'commit') {
      throw new Error(`${remoteRef} is not a commit, so it can't be scanned.`);
    }
    pushed.push(object);
    if (!/^0+$/.test(current) && succeeds('cat-file', '-e', `${current}^{commit}`)) {
      known.push(current);
    }
  }
  if (!pushed.length) {
    return;
  }
  if (!known.length) {
    throw new Error(`can't tell which commits "${remote}" already has. Run "git fetch <remote>" and push to that remote by its name.`);
  }
  scanCommits([...new Set(pushed), '--not', ...new Set(known)]);
};

const scanCheckout = (): void => {
  if (!succeeds('rev-parse', '--git-dir')) {
    if (process.env.CI) {
      throw new Error('not a git checkout');
    }
    console.warn('check-private: skipped, not a git checkout');
    return;
  }
  scanFiles();
  if (!succeeds('rev-parse', '--verify', 'HEAD')) {
    console.log('check-private: no commits here, scanned the files only'); // The deploy build.
  } else if (succeeds('rev-parse', '--verify', 'refs/remotes/origin/main')) {
    scanCommits(['HEAD', '--not', 'refs/remotes/origin/main']);
  } else if (process.env.CI) {
    console.log('check-private: no origin/main here, scanned the files only'); // CI checks out a single commit.
  } else {
    throw new Error(`can't tell which commits are new, because there is no origin/main. Run "git fetch origin main:refs/remotes/origin/main".`);
  }
};

const hookMarker = '# Installed by scripts/check-private.ts';
const hookScript = `#!/bin/sh\n${hookMarker}\nexec bun "$(dirname "$0")/check-private.ts" --pre-push "$@"\n`;

/** All worktrees share one hook, so it comes from origin/main: a draft or an old branch must not change it for the others. */
const hookSource = (): ((name: string) => string) => {
  const onMain = (name: string): string => git(['show', `refs/remotes/origin/main:scripts/${name}`]);
  try {
    if (onMain('check-private.ts').includes(hookMarker)) {
      return onMain;
    }
  } catch {
    // No origin/main, or no such file there.
  }
  return (name) => readFileSync(path.join(import.meta.dirname, name), 'utf8');
};

/** Installs copies, so the hook also runs while a branch without these scripts is checked out. */
const installPrePush = (): void => {
  const absolute = (...args: string[]): string => git(['rev-parse', '--path-format=absolute', ...args]).trimEnd();
  const directory = path.join(absolute('--git-common-dir'), 'hooks');
  if (path.resolve(absolute('--git-path', 'hooks')) !== path.resolve(directory)) {
    throw new Error('core.hooksPath is set, so git would not run the pre-push check. Unset it for this repository.');
  }
  const hook = path.join(directory, 'pre-push');
  if (existsSync(hook) && !readFileSync(hook, 'utf8').includes(hookMarker)) {
    throw new Error(`there is another pre-push hook at ${hook}, so the check can't be installed.`);
  }
  mkdirSync(directory, { recursive: true });
  const source = hookSource();
  const contents = {
    'private-data.ts': source('private-data.ts'),
    'check-private.ts': source('check-private.ts'),
    'pre-push': hookScript
  };
  for (const [name, text] of Object.entries(contents)) {
    const target = path.join(directory, name);
    if (!existsSync(target) || readFileSync(target, 'utf8') !== text || !(statSync(target).mode & 0o100)) {
      writeFileSync(`${target}.${process.pid}`, text);
      chmodSync(`${target}.${process.pid}`, 0o755);
      renameSync(`${target}.${process.pid}`, target); // Another session may be pushing right now.
    }
  }
};

const beforeCommand = (): void => {
  const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8')) as { tool_input?: { command?: string } };
  const command = (input?.command ?? '').replaceAll('\\\n', ' ');
  const pushes = /\bgit\b[\s\S]*\bpush\b/.test(command);
  try {
    installPrePush();
  } catch (error) {
    if (pushes) {
      throw error;
    }
  }
  if (pushes && /\bpush\b[^\n;&|]*\s--no-veri|\s(?:-c\s*|--config-env[=\s]|config\s[^\n;&|]*)["']?core\.hookspath/i.test(command)) {
    throw new Error('this push would skip the pre-push check. Push without --no-verify and core.hooksPath.');
  }
};

const isHook = process.argv.includes('--hook');
try {
  if (isHook) {
    beforeCommand();
  } else if (isPrePush) {
    scanPush(process.argv[process.argv.indexOf('--pre-push') + 1]);
  } else {
    scanCheckout();
  }
  if (problems.size) {
    throw new Error(`private data must not reach this public repository (use example.com placeholders):\n${[...problems].join('\n')}`);
  }
} catch (error) {
  console.error(`check-private: ${error instanceof Error ? error.message : String(error)}`);
  // 2 makes Claude Code block the command and read the message.
  process.exit(isHook ? 2 : 1);
}
