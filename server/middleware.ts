import type { IncomingMessage, ServerResponse } from 'node:http';

import { getDashboard, getDashboardCard, listCards } from './api';
import { sendJson } from './headers';
import { checkRequestHost, getSettingsStore, handleSettingsRequest, parseAllowedHosts, type SettingsStore } from './settings';
import { canonicalTimeZone } from './services/shared';

const getRequestTimeZone = (request: IncomingMessage): string | undefined => {
  const value = request.headers['x-time-zone'];
  return canonicalTimeZone(Array.isArray(value) ? value[0] : value);
};

const notFoundMessages = {
  'not-found': 'Card not found',
  'not-configured': 'Card not configured',
  'client-only': 'Card has no server data'
} as const;

/**
 * Routes `/api/*`. Mounted at `/api` by Vite (which strips the prefix) and at `/` by
 * `server/index.ts`, so both path forms are accepted. `store` is a parameter for tests.
 */
export const handleApiRequest = async (
  request: IncomingMessage,
  response: ServerResponse,
  store: SettingsStore = getSettingsStore()
): Promise<void> => {
  // Vite strips `/api`, which can leave a path that is not a valid URL, such as `//`.
  const url = URL.parse(request.url ?? '/', 'http://localhost');
  if (!url) {
    sendJson(response, 400, { error: 'Bad request' });
    return;
  }

  // Read per request: Vite loads `.env` after this module.
  const allowedHosts = parseAllowedHosts(process.env);
  const refused = checkRequestHost(request.headers, allowedHosts);
  if (refused) {
    sendJson(response, refused.status, refused.body);
    return;
  }

  if (url.pathname === '/settings' || url.pathname === '/api/settings') {
    try {
      const result = await handleSettingsRequest(request, store, { allowedHosts });
      sendJson(response, result.status, result.body, result.headers);
    } catch (error) {
      console.error(error);
      sendJson(response, 500, { error: 'Settings request failed' });
    }
    return;
  }

  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Method not allowed' }, { Allow: 'GET' });
    return;
  }

  if (url.pathname === '/cards' || url.pathname === '/api/cards') {
    sendJson(response, 200, listCards());
    return;
  }

  if (url.pathname === '/dashboard' || url.pathname === '/api/dashboard') {
    try {
      const { settings } = await store.read();
      sendJson(response, 200, await getDashboard(getRequestTimeZone(request), undefined, undefined, settings));
    } catch (error) {
      console.error(error);
      sendJson(response, 500, {
        error: 'Dashboard request failed'
      });
    }
    return;
  }

  const cardMatch = url.pathname.match(/^\/(?:api\/)?dashboard\/([^/]+)$/);
  if (cardMatch) {
    try {
      const { settings } = await store.read();
      const result = await getDashboardCard(cardMatch[1] ?? '', getRequestTimeZone(request), undefined, undefined, settings);
      if (result.status === 'ok') {
        sendJson(response, 200, result.payload);
      } else {
        sendJson(response, 404, { error: notFoundMessages[result.status] });
      }
    } catch (error) {
      console.error(error);
      sendJson(response, 500, {
        error: 'Card request failed'
      });
    }
    return;
  }

  sendJson(response, 404, { error: 'Not found' });
};
