import type { IncomingHttpHeaders, IncomingMessage } from 'node:http';

import { maxSettingsBytes, normalizeSettings, validateSettings, type SettingsErrorResponse, type SettingsResponse } from '../../src/settings';
import { getEnv, type CardEnv } from '../services/shared';
import { SettingsConflictError, settingsEtag, SettingsStorageError, type SettingsStore } from './store';

export type HttpResult = { status: number; body: SettingsResponse | SettingsErrorResponse; headers?: Record<string, string> };

const header = (headers: IncomingHttpHeaders, name: string): string | undefined => {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
};

/** `ALLOWED_HOSTS`: host names (optionally with `:port`) the API answers to, lower case; `undefined` when unset. */
export const parseAllowedHosts = (env: CardEnv): string[] | undefined => {
  const hosts = (getEnv('ALLOWED_HOSTS', env) ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return hosts.length ? hosts : undefined;
};

/** True when `host` (a `Host` header) is in the list; an entry without a port matches any port. */
export const isAllowedHost = (host: string | undefined, allowedHosts: readonly string[]): boolean => {
  const value = host?.trim().toLowerCase();
  if (!value) {
    return false;
  }
  const name = value.replace(/:\d+$/, '');
  return allowedHosts.some((entry) => entry === value || (!/:\d+$/.test(entry) && entry === name));
};

/** Host names of the machine or container itself, which local health checks use. */
const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

/**
 * Host validation for every API request: with `allowedHosts` (`ALLOWED_HOSTS`), the `Host` header
 * must be one of them or a loopback name. Returns the error response, or `null` when the request may
 * continue. Saving settings also needs `checkWriteRequest`, which does not accept loopback names
 * unless they are listed.
 */
export const checkRequestHost = (headers: IncomingHttpHeaders, allowedHosts?: readonly string[]): { status: number; body: { error: string } } | null =>
  allowedHosts && !isAllowedHost(header(headers, 'host'), [...allowedHosts, ...loopbackHosts])
    ? { status: 403, body: { error: 'This host name is not in ALLOWED_HOSTS.' } }
    : null;

/**
 * Guards for requests that change settings. The API has no authentication (it is meant for a
 * LAN or tailnet), so these only stop other web sites from writing through a visitor's browser:
 * the body must be JSON (`Content-Type: application/json`, which browsers cannot send cross-site
 * without a preflight that this server never answers), and a browser's `Sec-Fetch-Site` and
 * `Origin` must match the host the request was sent to. Clients without those headers (curl,
 * scripts) are allowed. With `allowedHosts` (`ALLOWED_HOSTS`), the `Host` header must also be one
 * of them.
 * Returns the error response, or `null` when the request may continue.
 */
export const checkWriteRequest = (headers: IncomingHttpHeaders, allowedHosts?: readonly string[]): HttpResult | null => {
  if (allowedHosts && !isAllowedHost(header(headers, 'host'), allowedHosts)) {
    return { status: 403, body: { error: 'This host name is not allowed to change settings (ALLOWED_HOSTS).' } };
  }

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

const withEtag = (status: number, body: SettingsResponse): HttpResult => ({ status, body, headers: { ETag: settingsEtag(body.settings) } });

/**
 * `GET` and `PUT /api/settings`. Responses with settings carry an `ETag`; a `PUT` with `If-Match`
 * is refused with `409` (and the current settings) when the settings changed since. A `PUT`
 * without `If-Match` always writes.
 */
export const handleSettingsRequest = async (
  request: IncomingMessage,
  store: SettingsStore,
  { allowedHosts }: { allowedHosts?: readonly string[] } = {}
): Promise<HttpResult> => {
  if (request.method === 'GET') {
    return withEtag(200, await store.read());
  }

  if (request.method !== 'PUT') {
    return { status: 405, body: { error: 'Method not allowed' }, headers: { Allow: 'GET, PUT' } };
  }

  const rejected = checkWriteRequest(request.headers, allowedHosts);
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

  const sent = validateSettings(raw);
  // The store adds the cards that are missing, and with those the document must still be one that can be loaded and saved.
  const result = sent.ok ? validateSettings(normalizeSettings(sent.settings)) : sent;
  if (!result.ok) {
    return { status: 400, body: { error: result.error } };
  }

  try {
    return withEtag(200, await store.write(result.settings, { ifMatch: header(request.headers, 'if-match') }));
  } catch (error) {
    if (error instanceof SettingsConflictError) {
      const { settings, storage } = error.current;
      return { status: 409, body: { error: error.message, settings, storage }, headers: { ETag: settingsEtag(settings) } };
    }
    if (error instanceof SettingsStorageError) {
      return { status: 503, body: { error: error.message, storage: (await store.read()).storage } };
    }
    throw error;
  }
};
