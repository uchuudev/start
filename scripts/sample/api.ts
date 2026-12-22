import { mkdtempSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Plugin } from 'vite';

import { listCards } from '../../server/api';
import { sendJson } from '../../server/headers';
import { createSettingsStore, handleSettingsRequest } from '../../server/settings';
import { samplePayloads } from './data';

/**
 * Mounts a sample `/api` in Vite's dev or preview server: every card is configured and shows
 * made-up data. It reads no env, calls no upstream, and saves settings in a temporary directory.
 */
export const sampleApiPlugin = (now?: Date): Plugin => {
  const store = createSettingsStore({ dataDir: mkdtempSync(path.join(tmpdir(), 'start-sample-')) });

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (pathname === '/settings') {
      const result = await handleSettingsRequest(request, store);
      return sendJson(response, result.status, result.body, result.headers);
    }
    if (pathname === '/cards') {
      const catalog = listCards({});
      return sendJson(response, 200, { ...catalog, cards: catalog.cards.map((card) => ({ ...card, configured: true })) });
    }
    const payloads: Record<string, unknown> = samplePayloads(now ?? new Date());
    const payload = payloads[pathname.replace(/^\/dashboard\//, '')];
    return payload ? sendJson(response, 200, payload) : sendJson(response, 404, { error: 'Not found' });
  };

  const mount = (server: { middlewares: { use: (route: string, handler: (request: IncomingMessage, response: ServerResponse) => void) => unknown } }): void => {
    server.middlewares.use('/api', (request, response) => {
      handle(request, response).catch((error: unknown) => {
        console.error(error);
        sendJson(response, 500, { error: 'Sample request failed' });
      });
    });
  };

  return { name: 'start-sample-api', configureServer: mount, configurePreviewServer: mount };
};
