import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultSettings, maxSettingsBytes, setCardOptions, setCardVisible } from '../../../src/settings';
import { handleApiRequest } from '../../middleware';
import { checkWriteRequest } from '../http';
import { createSettingsStore, type SettingsStore } from '../store';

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
        const { SettingsStorageError } = await import('../store');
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
