import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getCoolify, mapCoolifyResource, normalizeBaseUrl, parseCoolifyStatus } from '../coolify';
import { clearCache } from '../shared';

const TOKEN = '1|test-token-value';

beforeEach(() => {
  vi.stubEnv('COOLIFY_API_URL', 'https://coolify.example.com');
  vi.stubEnv('COOLIFY_API_TOKEN', TOKEN);
  vi.stubEnv('COOLIFY_TAG', '');
  vi.stubEnv('COOLIFY_INCLUDE_SERVICES', '');
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => clearCache());

type Route = (url: URL, init?: RequestInit) => Response | Promise<Response>;

const mockFetch = (routes: Record<string, Route>) => {
  const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    const route = routes[url.pathname];
    return route ? route(url, init) : new Response('not found', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('normalizeBaseUrl', () => {
  it.each([
    ['https://coolify.example.com', 'https://coolify.example.com/api/v1'],
    ['https://coolify.example.com/', 'https://coolify.example.com/api/v1'],
    ['https://coolify.example.com/api', 'https://coolify.example.com/api/v1'],
    ['https://coolify.example.com/api/v1/', 'https://coolify.example.com/api/v1']
  ])('%s -> %s', (input, expected) => {
    expect(normalizeBaseUrl(input)).toBe(expected);
  });
});

describe('parseCoolifyStatus', () => {
  it.each([
    ['running:healthy', { status: 'running', health: 'healthy', state: 'up' }],
    ['running:unknown', { status: 'running', health: undefined, state: 'up' }],
    ['running:unhealthy', { status: 'running', health: 'unhealthy', state: 'degraded' }],
    ['running (healthy)', { status: 'running', health: 'healthy', state: 'up' }],
    ['restarting:unhealthy', { status: 'restarting', health: 'unhealthy', state: 'degraded' }],
    ['exited:unhealthy', { status: 'exited', health: 'unhealthy', state: 'down' }],
    ['Exited', { status: 'exited', health: undefined, state: 'down' }],
    [undefined, { status: 'unknown', health: undefined, state: 'unknown' }],
    ['something-new', { status: 'something-new', health: undefined, state: 'unknown' }]
  ])('%s', (input, expected) => {
    expect(parseCoolifyStatus(input)).toEqual(expected);
  });
});

describe('mapCoolifyResource', () => {
  it('maps an application with several domains to the first http(s) URL', () => {
    expect(
      mapCoolifyResource(
        {
          uuid: 'abc123',
          name: 'blog',
          status: 'running:healthy',
          fqdn: 'https://blog.example.com,https://www.blog.example.com',
          git_branch: 'main',
          updated_at: '2026-12-01T10:00:00.000000Z'
        },
        'application'
      )
    ).toEqual({
      id: 'application:abc123',
      kind: 'application',
      name: 'blog',
      status: 'running',
      health: 'healthy',
      state: 'up',
      url: 'https://blog.example.com/',
      branch: 'main',
      updatedAt: '2026-12-01T10:00:00.000000Z',
      faviconUrl: 'https://blog.example.com/favicon.ico'
    });
  });

  it('ignores non-http URLs and missing names', () => {
    const app = mapCoolifyResource({ uuid: 'x1', fqdn: 'javascript:alert(1)', status: 'exited' }, 'service');
    expect(app).toMatchObject({ id: 'service:x1', name: 'x1', url: undefined, faviconUrl: undefined, state: 'down' });
  });
});

describe('getCoolify', () => {
  it('reports missing configuration without calling the API', async () => {
    vi.stubEnv('COOLIFY_API_TOKEN', '');
    const fetchMock = mockFetch({});

    const section = await getCoolify();
    expect(section).toMatchObject({ status: 'missing-config', apps: [] });
    expect(section.message).toMatch(/COOLIFY_API_URL and COOLIFY_API_TOKEN/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lists applications and services, problems first, with a bearer token and no redirects', async () => {
    const fetchMock = mockFetch({
      '/api/v1/applications': () =>
        Response.json([
          { uuid: 'a1', name: 'web', status: 'running:healthy', fqdn: 'https://web.example.com' },
          { uuid: 'a2', name: 'api', status: 'exited:unhealthy' }
        ]),
      '/api/v1/services': () => Response.json([{ uuid: 's1', name: 'analytics', status: 'running:unhealthy' }])
    });

    const section = await getCoolify();
    expect(section.status).toBe('ready');
    expect(section.apps.map((app) => [app.name, app.state])).toEqual([
      ['api', 'down'],
      ['analytics', 'degraded'],
      ['web', 'up']
    ]);

    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init?.redirect).toBe('manual');
  });

  it('passes COOLIFY_TAG through and can skip services', async () => {
    vi.stubEnv('COOLIFY_TAG', 'homelab');
    vi.stubEnv('COOLIFY_INCLUDE_SERVICES', 'false');
    const fetchMock = mockFetch({ '/api/v1/applications': () => Response.json([]) });

    expect((await getCoolify()).status).toBe('ready');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://coolify.example.com/api/v1/applications?tag=homelab');
  });

  it('still shows applications when the services endpoint fails', async () => {
    mockFetch({
      '/api/v1/applications': () => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }]),
      '/api/v1/services': () => new Response('boom', { status: 500 })
    });

    const section = await getCoolify();
    expect(section.status).toBe('ready');
    expect(section.apps.map((app) => app.name)).toEqual(['web']);
  });

  it.each([
    ['a rejected token', () => Response.json({ message: 'Unauthenticated.' }, { status: 401 }), /rejected the API token.*COOLIFY_API_TOKEN/],
    [
      'a disabled API',
      () => Response.json({ message: 'You are not allowed to access the API.' }, { status: 403 }),
      /API is disabled/
    ],
    ['a redirect', () => new Response(null, { status: 301, headers: { Location: 'https://elsewhere.example.com' } }), /redirected/],
    ['an HTML page', () => new Response('<html>login</html>', { status: 200 }), /non-JSON/],
    ['an unexpected JSON shape', () => Response.json({ hello: 'world' }), /unexpected response/],
    ['a server error', () => new Response('oops', { status: 500 }), /HTTP 500/]
  ])('gives a clear message for %s and never leaks the token', async (_label, respond, message) => {
    mockFetch({ '/api/v1/applications': respond, '/api/v1/services': () => Response.json([]) });

    const section = await getCoolify();
    expect(section.status).toBe('error');
    expect(section.message).toMatch(message);
    expect(JSON.stringify(section)).not.toContain(TOKEN);
    expect(JSON.stringify(section)).not.toContain('coolify.example.com');
  });

  it('reports an unreachable host', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));

    const section = await getCoolify();
    expect(section).toMatchObject({ status: 'error', message: 'Could not reach Coolify. Check COOLIFY_API_URL.' });
  });

  it('times out slow requests', async () => {
    vi.stubEnv('COOLIFY_TIMEOUT_MS', '20');
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)));

    const section = await getCoolify();
    expect(section).toMatchObject({ status: 'error', message: 'Coolify did not answer within 20ms.' });
  });
});
