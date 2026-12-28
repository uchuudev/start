import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { handleApiRequest } from './middleware';

let server: Server;
let failure: unknown;

beforeEach(async () => {
  failure = undefined;
  // Strips `/api` as Vite does, and answers a rejection, which would end the development server.
  server = createServer((req, res) => {
    req.url = req.url?.replace(/^\/api/, '');
    handleApiRequest(req, res).catch((error: unknown) => {
      failure = error;
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(() => new Promise((resolve) => server.close(resolve)));

/** The status for a path sent as it is; `fetch` would clean it up. */
const statusOf = (path: string): Promise<number | undefined> =>
  new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port: (server.address() as AddressInfo).port, path }, (res) => {
      res.resume().on('end', () => resolve(res.statusCode));
    })
      .on('error', reject)
      .end();
  });

it.each(['/api//', '/api///', '/api//[', '/api//a:b'])('answers the malformed path %s', async (path) => {
  expect(await statusOf(path)).toBe(400);
  expect(failure).toBeUndefined();
  expect(await statusOf('/api/cards')).toBe(200);
});
