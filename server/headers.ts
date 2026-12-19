import type { ServerResponse } from 'node:http';

import { buildId, buildIdHeader } from './build-id';

export const setSecurityHeaders = (response: ServerResponse): void => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
};

/** A JSON response that is never cached. No CORS headers are ever sent, so other sites cannot read `/api`. */
export const sendJson = (response: ServerResponse, statusCode: number, payload: unknown, headers: Record<string, string> = {}): void => {
  response.statusCode = statusCode;
  setSecurityHeaders(response);
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  // Lets an open tab notice a deploy (even on a 404 for a card id that no longer exists).
  response.setHeader(buildIdHeader, buildId);
  for (const [name, value] of Object.entries(headers)) {
    response.setHeader(name, value);
  }
  response.end(JSON.stringify(payload));
};
