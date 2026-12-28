import type { ReadStream } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { sendStatic } from './static';

let root: string;
let server: Server;
let origin: string;
/** The file that was last sent. */
let file: ReadStream | undefined;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'start-static-'));
  file = undefined;
  server = createServer((request, response) => {
    response.on('pipe', (source) => {
      file = source as ReadStream;
    });
    void sendStatic(request.url ?? '/', response, root);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(root, { recursive: true, force: true });
});

it('answers with an error while the page is not built, and keeps running', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  for (const url of ['/', '/assets/app.js']) {
    const response = await fetch(origin + url);
    expect(response.status).toBe(500);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).not.toContain(root);
  }

  await writeFile(path.join(root, 'index.html'), '<p>built</p>');
  expect(await (await fetch(origin)).text()).toBe('<p>built</p>');
});

it('serves files with a long cache time, and the page for every other path', async () => {
  await mkdir(path.join(root, 'assets'));
  await writeFile(path.join(root, 'index.html'), '<p>page</p>');
  await writeFile(path.join(root, 'assets', 'app.js'), 'run()');

  const script = await fetch(`${origin}/assets/app.js`);
  expect([await script.text(), script.headers.get('content-type')]).toEqual(['run()', 'text/javascript; charset=utf-8']);
  expect(script.headers.get('cache-control')).toContain('immutable');

  const page = await fetch(`${origin}/%2e%2e%2fpackage.json`);
  expect([await page.text(), page.headers.get('cache-control')]).toEqual(['<p>page</p>', null]);
});

it('closes the file when the browser disconnects half way', async () => {
  await writeFile(path.join(root, 'large.bin'), Buffer.alloc(20_000_000));

  const socket = connect((server.address() as AddressInfo).port, '127.0.0.1');
  socket.write('GET /large.bin HTTP/1.1\r\nHost: start.example.com\r\n\r\n');
  await new Promise((resolve) => socket.once('data', resolve));
  socket.destroy();

  await vi.waitFor(() => expect(file?.closed).toBe(true));
  expect(file?.bytesRead).toBeLessThan(20_000_000);
});
