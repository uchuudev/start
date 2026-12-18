import type { IncomingHttpHeaders, IncomingMessage } from 'node:http';

import { maxSettingsBytes, validateSettings, type SettingsErrorResponse, type SettingsResponse } from '../../src/settings';
import { SettingsStorageError, type SettingsStore } from './store';

export type HttpResult = { status: number; body: SettingsResponse | SettingsErrorResponse; headers?: Record<string, string> };

const header = (headers: IncomingHttpHeaders, name: string): string | undefined => {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
};

/**
 * Guards for requests that change settings. The API has no authentication (it is meant for a
 * LAN or tailnet), so these only stop other web sites from writing through a visitor's browser:
 * the body must be JSON (`Content-Type: application/json`, which browsers cannot send cross-site
 * without a preflight that this server never answers), and a browser's `Sec-Fetch-Site` and
 * `Origin` must match the host the request was sent to. Clients without those headers (curl,
 * scripts) are allowed. Returns the error response, or `null` when the request may continue.
 */
export const checkWriteRequest = (headers: IncomingHttpHeaders): HttpResult | null => {
  const site = header(headers, 'sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') {
    return { status: 403, body: { error: 'Cross-site requests cannot change settings.' } };
  }

  const origin = header(headers, 'origin');
  if (origin !== undefined) {
    const hosts = [header(headers, 'host'), header(headers, 'x-forwarded-host')]
      .flatMap((value) => (value ? value.split(',') : []))
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    let originHost: string | undefined;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      originHost = undefined;
    }
    if (!originHost || !hosts.includes(originHost)) {
      return { status: 403, body: { error: 'Cross-origin requests cannot change settings.' } };
    }
  }

  const contentType = header(headers, 'content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    return { status: 415, body: { error: 'Send settings as JSON (Content-Type: application/json).' } };
  }

  return null;
};

class BodyError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

/** Reads a JSON body of at most `limit` bytes. Rejects with a `BodyError` (413 or 400). */
export const readJsonBody = async (request: IncomingMessage, limit = maxSettingsBytes): Promise<unknown> => {
  const tooLarge = new BodyError(413, `Settings are larger than ${limit / 1024} KiB.`);
  const declared = Number(header(request.headers, 'content-length'));
  if (Number.isFinite(declared) && declared > limit) {
    throw tooLarge;
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer | string>) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    size += buffer.length;
    if (size > limit) {
      throw tooLarge;
    }
    chunks.push(buffer);
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new BodyError(400, 'The body is not valid JSON.');
  }
};

/** `GET` and `PUT /api/settings`. */
export const handleSettingsRequest = async (request: IncomingMessage, store: SettingsStore): Promise<HttpResult> => {
  if (request.method === 'GET') {
    return { status: 200, body: await store.read() };
  }

  if (request.method !== 'PUT') {
    return { status: 405, body: { error: 'Method not allowed' }, headers: { Allow: 'GET, PUT' } };
  }

  const rejected = checkWriteRequest(request.headers);
  if (rejected) {
    return rejected;
  }

  let raw: unknown;
  try {
    raw = await readJsonBody(request);
  } catch (error) {
    if (error instanceof BodyError) {
      return { status: error.status, body: { error: error.message } };
    }
    throw error;
  }

  const result = validateSettings(raw);
  if (!result.ok) {
    return { status: 400, body: { error: result.error } };
  }

  try {
    return { status: 200, body: await store.write(result.settings) };
  } catch (error) {
    if (error instanceof SettingsStorageError) {
      return { status: 503, body: { error: error.message, storage: (await store.read()).storage } };
    }
    throw error;
  }
};
