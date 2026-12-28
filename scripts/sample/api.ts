import { mkdtempSync, rmSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Plugin } from 'vite';

import { listCards } from '../../server/api';
import { sendJson } from '../../server/headers';
import { createSettingsStore, handleSettingsRequest } from '../../server/settings';
import { samplePayloads } from './data';

const signals = [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129]
] as const;

/** A temporary directory that is removed by `remove`, or when the process ends: also with Ctrl+C or a closed terminal. */
const temporaryDirectory = (): { directory: string; remove: () => void } => {
  const directory = mkdtempSync(path.join(tmpdir(), 'start-sample-'));
  // By default a signal ends the process without an `exit` event. Vite and Playwright listen too, to shut down first and
  // then exit. This runs before their listeners and is itself already removed, so any left are theirs or another plugin's.
  const onSignal = (signal: NodeJS.Signals): void => {
    if (!process.listenerCount(signal)) {
      process.exit(signals.find(([name]) => name === signal)?.[1]);
    }
  };
  const remove = (): void => {
    rmSync(directory, { recursive: true, force: true });
    process.off('exit', remove);
    signals.forEach(([signal]) => process.off(signal, onSignal));
  };
  process.once('exit', remove);
  signals.forEach(([signal]) => process.prependOnceListener(signal, onSignal));
  return { directory, remove };
};

/**
 * Mounts a sample `/api` in Vite's dev or preview server: every card is configured and shows
 * made-up data. It reads no env, calls no upstream, and saves settings in a temporary directory.
 */
export const sampleApiPlugin = (now?: Date): Plugin => {
  const { directory, remove } = temporaryDirectory();
  const store = createSettingsStore({ dataDir: directory });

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

  // Vite also closes the server, and makes a new plugin, when its configuration changes.
  return { name: 'start-sample-api', configureServer: mount, configurePreviewServer: mount, closeBundle: remove };
};
