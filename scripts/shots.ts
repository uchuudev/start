/**
 * Screenshots the approved design and the working tree with the same sample data and clock, and
 * writes `reference | current | difference` images to `.shots/` (gitignored).
 *
 *   bun run shots [--ref <commit>]
 *
 * Uses Playwright's Chromium, or else an installed Google Chrome. With neither, run
 * `bunx playwright-core install --with-deps chromium` once.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';

import { chromium, type Browser, type Page } from 'playwright-core';
import { preview } from 'vite';

import { sampleApiPlugin } from './sample/api';

/** The approved Tokyo design: main as of PR #44. Move it when Thomas approves a new design. */
const approvedDesign = '253e8b9';
const publicRepo = 'https://github.com/uchuudev/start.git';

const now = new Date('2026-06-15T09:41:00Z');
const views = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, '.shots');

const execute = promisify(execFile);
/** Runs a command and returns its output; a failure rejects with what it printed. */
const run = async (cwd: string, command: string, ...args: string[]): Promise<string> => (await execute(command, args, { cwd })).stdout.trim();

/** Checks out `ref` from this clone, or from GitHub when it is not here (shallow clone, no `.git`). */
const checkout = async (ref: string, dir: string): Promise<void> => {
  let source = root;
  let commit = ref;
  try {
    commit = await run(root, 'git', 'rev-parse', '--verify', `${ref}^{commit}`);
  } catch {
    source = publicRepo;
  }
  await run(root, 'git', 'clone', '--quiet', '--no-checkout', source, dir);
  await run(dir, 'git', 'checkout', '--quiet', '--detach', commit);
};

const buildReference = async (ref: string, dir: string): Promise<string> => {
  await checkout(ref, dir);
  await run(dir, 'bun', 'install', '--frozen-lockfile');
  await run(dir, 'bunx', 'vite', 'build');
  return path.join(dir, 'dist');
};

const buildCurrent = async (dist: string): Promise<string> => {
  await run(root, 'bunx', 'vite', 'build', '--outDir', dist, '--emptyOutDir');
  return dist;
};

/** Starts Playwright's Chromium, or Google Chrome when that does not start. Both designs are shot with the same browser. */
const launchBrowser = async (): Promise<Browser> => {
  try {
    return await chromium.launch();
  } catch (error) {
    // With no Chrome either, the first error is the useful one: it says how to install Chromium.
    return await chromium.launch({ channel: 'chrome' }).catch(() => Promise.reject(error));
  }
};

const shoot = async (browser: Browser, dist: string): Promise<Map<string, Buffer>> => {
  const server = await preview({
    configFile: false,
    root: path.dirname(dist),
    build: { outDir: dist },
    plugins: [sampleApiPlugin(now)],
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'warn'
  });
  const address = server.httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('The preview server has no port');
  }
  const origin = `http://127.0.0.1:${address.port}`;

  const shootView = async (view: keyof typeof views, colorScheme: 'light' | 'dark'): Promise<Array<[string, Buffer]>> => {
    const context = await browser.newContext({ ...views[view], colorScheme, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
    // Nothing but the local page: no real service can end up in a screenshot.
    await context.route((url) => url.origin !== origin && url.protocol.startsWith('http'), (route) => route.abort());
    const page = await context.newPage();
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.clock.setFixedTime(now);
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByText('example-host').waitFor();
    await page.locator('button[aria-label="Refresh"]:enabled').waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const whole = await page.screenshot({ fullPage: true, animations: 'disabled' });

    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('dialog', { name: 'Settings' }).waitFor();
    const settings = await page.screenshot({ animations: 'disabled' });
    await context.close();
    if (errors.length) {
      throw new AggregateError(errors, `The page threw errors (${view}, ${colorScheme}): ${errors.map((error) => error.message).join('; ')}`);
    }
    return [
      [`${view}-${colorScheme}`, whole],
      [`${view}-${colorScheme}-settings`, settings]
    ];
  };

  const shots = await Promise.all([
    shootView('desktop', 'light'),
    shootView('desktop', 'dark'),
    shootView('phone', 'light'),
    shootView('phone', 'dark')
  ]);
  await server.close();
  return new Map(shots.flat());
};

/** Draws both shots and their changed pixels (red) side by side; returns the image and the changed share. */
const compare = async (page: Page, reference: Buffer, current: Buffer): Promise<{ image: Buffer; changed: number }> => {
  const result = await page.evaluate(
    async (sources) => {
      const images = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          return image;
        })
      );
      const width = Math.max(...images.map((image) => image.width));
      const height = Math.max(...images.map((image) => image.height));
      const canvas = document.createElement('canvas');
      canvas.width = width * 3;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        throw new Error('No canvas');
      }
      images.forEach((image, index) => context.drawImage(image, index * width, 0));
      const before = context.getImageData(0, 0, width, height).data;
      const after = context.getImageData(width, 0, width, height).data;
      const difference = context.createImageData(width, height);
      let count = 0;
      for (let i = 0; i < before.length; i += 4) {
        const differs = [0, 1, 2, 3].some((channel) => before[i + channel] !== after[i + channel]);
        count += differs ? 1 : 0;
        difference.data.set(differs ? [220, 0, 0, 255] : [240, 240, 240, 255], i);
      }
      context.putImageData(difference, width * 2, 0);
      return { url: canvas.toDataURL('image/png'), changed: count / (width * height) };
    },
    [reference.toString('base64'), current.toString('base64')]
  );
  return { image: Buffer.from(result.url.split(',')[1] ?? '', 'base64'), changed: result.changed };
};

const { values } = parseArgs({ options: { ref: { type: 'string', default: approvedDesign } } });
const work = mkdtempSync(path.join(tmpdir(), 'start-shots-'));
let browser: Browser | undefined;

try {
  browser = await launchBrowser();
  const [referenceDist, currentDist] = await Promise.all([
    buildReference(values.ref, path.join(work, 'reference')),
    buildCurrent(path.join(work, 'current', 'dist'))
  ]);
  const reference = await shoot(browser, referenceDist);
  const current = await shoot(browser, currentDist);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir);
  const page = await browser.newPage();
  for (const [name, shot] of current) {
    const { image, changed } = await compare(page, reference.get(name) as Buffer, shot);
    writeFileSync(path.join(outDir, `${name}.png`), shot);
    writeFileSync(path.join(outDir, `${name}-compare.png`), image);
    console.log(`${name.padEnd(24)} ${(changed * 100).toFixed(2)}% changed`);
  }
  console.log(`Images: ${path.relative(process.cwd(), outDir) || '.'}/<name>-compare.png (reference ${values.ref} | current | difference)`);
} finally {
  await browser?.close();
  rmSync(work, { recursive: true, force: true });
}
process.exit(0);
