import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultSettings, maxSettingsBytes, setCardOptions, setCardVisible } from '../../../src/settings';
import { handleApiRequest } from '../../middleware';
import { checkWriteRequest, isAllowedHost, parseAllowedHosts } from '../http';
import { createSettingsStore, SettingsStorageError, type SettingsStore } from '../store';

let dataDir: string;
let store: SettingsStore;
let server: Server;
let port: number;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'start-settings-http-'));
  store = createSettingsStore({ dataDir });
  server = createServer((req, res) => void handleApiRequest(req, res, store));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dataDir, { recursive: true, force: true });
});

type Reply = { status: number; headers: IncomingHttpHeaders; body: Record<string, unknown> };

/** A raw request, so tests control Host, Origin and Sec-Fetch-Site (fetch would not). */
const send = (method: string, urlPath: string, { body, headers = {} }: { body?: string; headers?: Record<string, string> } = {}): Promise<Reply> =>
  new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, method, path: urlPath, headers: { Host: 'start.example.com', ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        text += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} }));
    });
    req.on('error', reject);
    req.end(body);
  });

const json = { 'Content-Type': 'application/json' };
const put = (body: unknown, headers: Record<string, string> = json): Promise<Reply> =>
  send('PUT', '/api/settings', { body: typeof body === 'string' ? body : JSON.stringify(body), headers });

describe('GET /api/settings', () => {
  it('returns defaults and the storage status, never cached and without CORS headers', async () => {
    const reply = await send('GET', '/api/settings');
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({ settings: defaultSettings(), storage: { writable: true, persisted: false, recovered: false } });
    expect(reply.headers['cache-control']).toBe('no-store');
    expect(reply.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('also answers on the path Vite uses (prefix stripped)', async () => {
    await expect(send('GET', '/settings')).resolves.toMatchObject({ status: 200 });
  });
});

describe('PUT /api/settings', () => {
  it('saves a valid document, which later reads and dashboard requests use', async () => {
    const settings = setCardOptions(setCardVisible(defaultSettings(), 'wanikani', false), 'currency', { base: 'EUR', symbols: ['USD'] });
    const reply = await put(settings, { ...json, Origin: 'http://start.example.com', 'Sec-Fetch-Site': 'same-origin' });
    expect(reply.status).toBe(200);
    expect(reply.body.settings).toEqual(settings);
    expect(reply.headers['cache-control']).toBe('no-store');

    expect((await send('GET', '/api/settings')).body.settings).toEqual(settings);
    expect(JSON.parse(await readFile(path.join(dataDir, 'settings.json'), 'utf8'))).toEqual(settings);
  });

  it('accepts JSON with a charset and requests without browser headers (curl)', async () => {
    await expect(put(defaultSettings(), { 'Content-Type': 'application/json; charset=utf-8' })).resolves.toMatchObject({ status: 200 });
  });

  it('rejects invalid documents with 400 and a message', async () => {
    const reply = await put({ version: 1, cards: [{ id: 'calendar', visible: true, options: { limit: 500 } }] });
    expect(reply).toMatchObject({ status: 400, body: { error: expect.stringMatching(/limit must be a whole number/) } });
    await expect(put({ theme: 'dark', hiddenCards: [] })).resolves.toMatchObject({ status: 400 });
    await expect(put('{"version": 1,')).resolves.toMatchObject({ status: 400, body: { error: 'The body is not valid JSON.' } });
    expect((await send('GET', '/api/settings')).body.storage).toMatchObject({ persisted: false });
  });

  it('rejects bodies over the size limit with 413', async () => {
    const big = JSON.stringify({ version: 1, cards: [{ id: 'x', visible: true, options: { pad: 'x'.repeat(maxSettingsBytes) } }] });
    await expect(put(big)).resolves.toMatchObject({ status: 413 });
  });

  it.each([
    ['too many entries', Array.from({ length: 95 }, (_, index) => ({ id: `custom-${index}`, visible: true })), /at most 100/],
    ['too large', [{ id: 'custom', visible: true, options: { pad: 'x'.repeat(maxSettingsBytes - 100) } }], /larger than 64 KiB/]
  ])('rejects a document that would be %s once the missing cards are added', async (_label, cards, error) => {
    // Otherwise it could not be loaded after a restart, or not be saved again.
    await expect(put({ version: 1, cards })).resolves.toMatchObject({ status: 400, body: { error: expect.stringMatching(error) } });
    expect((await send('GET', '/api/settings')).body.storage).toMatchObject({ persisted: false });
  });

  it('requires Content-Type: application/json (415)', async () => {
    await expect(put(defaultSettings(), { 'Content-Type': 'text/plain' })).resolves.toMatchObject({ status: 415 });
    await expect(put(defaultSettings(), {})).resolves.toMatchObject({ status: 415 });
    await expect(put(defaultSettings(), { 'Content-Type': 'application/x-www-form-urlencoded' })).resolves.toMatchObject({ status: 415 });
  });

  it('rejects cross-origin and cross-site writes (403)', async () => {
    await expect(put(defaultSettings(), { ...json, Origin: 'https://evil.example.org' })).resolves.toMatchObject({ status: 403 });
    await expect(put(defaultSettings(), { ...json, Origin: 'null' })).resolves.toMatchObject({ status: 403 });
    await expect(put(defaultSettings(), { ...json, 'Sec-Fetch-Site': 'cross-site' })).resolves.toMatchObject({ status: 403 });
    await expect(put(defaultSettings(), { ...json, 'Sec-Fetch-Site': 'same-site' })).resolves.toMatchObject({ status: 403 });
    expect((await send('GET', '/api/settings')).body.storage).toMatchObject({ persisted: false });
  });

  it('answers 405 for other methods', async () => {
    const reply = await send('POST', '/api/settings', { body: '{}', headers: json });
    expect(reply.status).toBe(405);
    expect(reply.headers.allow).toBe('GET, PUT');
    await expect(send('DELETE', '/api/dashboard')).resolves.toMatchObject({ status: 405 });
  });

  it('answers 503 with the storage status when DATA_DIR is not writable', async () => {
    const failing: SettingsStore = {
      read: store.read,
      write: async () => {
        throw new SettingsStorageError();
      }
    };
    server.removeAllListeners('request');
    server.on('request', (req, res) => void handleApiRequest(req, res, failing));

    const reply = await put(defaultSettings());
    expect(reply.status).toBe(503);
    expect(reply.body.error).toMatch(/can't be saved on this server/);
    expect(reply.body.storage).toEqual(expect.objectContaining({ persisted: false }));
  });
});

describe('dashboard with settings', () => {
  it('leaves hidden cards out of /api/dashboard', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ date: '2026-12-18', rates: { USD: 1.2 } })));
    vi.stubEnv('SYSTEM_TEMPERATURE_ROOT', '/nonexistent');
    await put(setCardVisible(defaultSettings(), 'server', false));

    const reply = await send('GET', '/api/dashboard');
    expect(Object.keys(reply.body.cards as object)).not.toContain('server');
    expect(Object.keys(reply.body.cards as object)).toContain('currency');
  });
});

describe('ETag and If-Match', () => {
  it('answers 409 with the current settings when another device saved first', async () => {
    const first = await send('GET', '/api/settings');
    const etag = first.headers.etag as string;
    expect(etag).toMatch(/^".+"$/);

    const saved = await put(setCardVisible(defaultSettings(), 'wanikani', false), { ...json, 'If-Match': etag });
    expect(saved.status).toBe(200);
    expect(saved.headers.etag).not.toBe(etag);
    expect((await send('GET', '/api/settings')).headers.etag).toBe(saved.headers.etag);

    // A second device still holds the first ETag.
    const stale = await put(setCardVisible(defaultSettings(), 'coolify', false), { ...json, 'If-Match': etag });
    expect(stale.status).toBe(409);
    expect(stale.body.settings).toEqual(setCardVisible(defaultSettings(), 'wanikani', false));
    expect(stale.headers.etag).toBe(saved.headers.etag);
    expect((await send('GET', '/api/settings')).body.settings).toEqual(setCardVisible(defaultSettings(), 'wanikani', false));

    // Without If-Match (curl) the save always applies.
    await expect(put(defaultSettings())).resolves.toMatchObject({ status: 200 });
  });
});

describe('ALLOWED_HOSTS', () => {
  it('when set, saves settings only for listed hosts', async () => {
    vi.stubEnv('ALLOWED_HOSTS', 'start.example.com, localhost:5173');
    await expect(put(defaultSettings())).resolves.toMatchObject({ status: 200 });
    await expect(put(defaultSettings(), { ...json, Host: 'localhost:5173' })).resolves.toMatchObject({ status: 200 });
    const other = await put(defaultSettings(), { ...json, Host: 'other.example.net' });
    expect(other.status).toBe(403);
    expect(other.body.error).toMatch(/ALLOWED_HOSTS/);
    await expect(put(defaultSettings(), { ...json, Host: 'localhost:8080' })).resolves.toMatchObject({ status: 403 });
  });

  it.each(['/api/settings', '/api/cards', '/api/dashboard', '/api/dashboard/server', '/api/unknown', '/settings', '/cards'])(
    'when set, reads %s only for listed hosts',
    async (urlPath) => {
      vi.stubGlobal('fetch', vi.fn(async () => Response.json({ rates: {} })));
      vi.stubEnv('ALLOWED_HOSTS', 'start.example.com');
      const refused = await send('GET', urlPath, { headers: { Host: 'other.example.net' } });
      expect(refused).toMatchObject({ status: 403, body: { error: 'This host name is not in ALLOWED_HOSTS.' } });
      expect(Object.keys(refused.body)).toEqual(['error']);
      expect((await send('GET', urlPath, { headers: { Host: 'start.example.com:8443' } })).status).not.toBe(403);
    }
  );

  it.each(['localhost:3000', '127.0.0.1:3000', '[::1]:3000', 'localhost'])('when set, local health checks (%s) can still read but not save', async (host) => {
    vi.stubEnv('ALLOWED_HOSTS', 'start.example.com');
    await expect(send('GET', '/api/cards', { headers: { Host: host } })).resolves.toMatchObject({ status: 200 });
    await expect(put(defaultSettings(), { ...json, Host: host })).resolves.toMatchObject({ status: 403 });
  });

  it('unset: any host may read and save', async () => {
    await expect(put(defaultSettings(), { ...json, Host: 'other.example.net' })).resolves.toMatchObject({ status: 200 });
    await expect(send('GET', '/api/cards', { headers: { Host: 'other.example.net' } })).resolves.toMatchObject({ status: 200 });
  });

  it('parses the list and matches entries without a port on any port', () => {
    expect(parseAllowedHosts({})).toBeUndefined();
    expect(parseAllowedHosts({ ALLOWED_HOSTS: ' , ' })).toBeUndefined();
    expect(parseAllowedHosts({ ALLOWED_HOSTS: 'Start.Example.com, localhost:5173' })).toEqual(['start.example.com', 'localhost:5173']);
    expect(isAllowedHost('start.example.com:3000', ['start.example.com'])).toBe(true);
    expect(isAllowedHost('START.example.com', ['start.example.com'])).toBe(true);
    expect(isAllowedHost('localhost:3000', ['localhost:5173'])).toBe(false);
    expect(isAllowedHost(undefined, ['localhost'])).toBe(false);
  });
});

describe('checkWriteRequest', () => {
  it('matches Origin against Host or X-Forwarded-Host, ignoring the scheme (TLS proxies)', () => {
    expect(checkWriteRequest({ host: 'start.example.com', origin: 'https://start.example.com', 'content-type': 'application/json' })).toBeNull();
    expect(
      checkWriteRequest({ host: 'app:3000', 'x-forwarded-host': 'start.example.com', origin: 'https://start.example.com', 'content-type': 'application/json' })
    ).toBeNull();
    expect(checkWriteRequest({ host: 'start.example.com:8080', origin: 'http://start.example.com', 'content-type': 'application/json' })?.status).toBe(403);
    expect(checkWriteRequest({ host: 'start.example.com', origin: 'not a url', 'content-type': 'application/json' })?.status).toBe(403);
    expect(checkWriteRequest({ 'sec-fetch-site': 'none', 'content-type': 'application/json' })).toBeNull();
  });
});
