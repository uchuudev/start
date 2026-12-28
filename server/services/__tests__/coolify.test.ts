import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadCard } from '../../cards/__tests__/load-card';
import { coolifyCard } from '../../cards/coolify';
import { createRegistry } from '../../cards/registry';
import { forgetServiceTags, mapCoolifyResource, normalizeBaseUrl, parseCoolifyStatus } from '../coolify';

const TOKEN = '1|test-token-value';

beforeEach(() => {
  vi.stubEnv('COOLIFY_API_URL', 'https://coolify.example.com');
  vi.stubEnv('COOLIFY_API_TOKEN', TOKEN);
  vi.stubEnv('COOLIFY_TAG', '');
  vi.stubEnv('COOLIFY_INCLUDE_SERVICES', '');
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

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

describe('coolify card', () => {
  it('is configured only with a URL and a token', () => {
    expect(coolifyCard.isConfigured({ COOLIFY_API_URL: 'https://coolify.example.com', COOLIFY_API_TOKEN: 'x' })).toBe(true);
    expect(coolifyCard.isConfigured({ COOLIFY_API_URL: 'https://coolify.example.com', COOLIFY_API_TOKEN: '  ' })).toBe(false);
    expect(coolifyCard.isConfigured({ COOLIFY_API_TOKEN: 'x' })).toBe(false);
  });

  it('uses only COOLIFY_API_URL: without it the card is not set up and nothing is requested', async () => {
    const env = { COOLIFY_URL: 'https://other.example.com', COOLIFY_API_TOKEN: 'x' };
    const fetchMock = mockFetch({});

    expect(coolifyCard.isConfigured(env)).toBe(false);
    await expect(createRegistry([coolifyCard]).load('coolify', { env })).resolves.toEqual({ status: 'not-configured' });
    await expect(
      coolifyCard.fetch({ env, options: { hidden: [] }, timeZone: undefined, signal: new AbortController().signal })
    ).rejects.toThrow('Coolify is not configured.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hides apps named in the hidden option', async () => {
    mockFetch({
      '/api/v1/applications': () => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }, { uuid: 'a2', name: 'Admin', status: 'running' }]),
      '/api/v1/services': () => Response.json([])
    });

    const section = await loadCard('coolify', { options: { hidden: ['admin', 42] } });
    expect(section.apps.map((app) => app.name)).toEqual(['web']);
  });

  it('hides apps by uuid too', async () => {
    mockFetch({
      '/api/v1/applications': () => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }, { uuid: 'A2', name: 'Admin', status: 'running' }]),
      '/api/v1/services': () => Response.json([{ uuid: 's1', name: 'db', status: 'running' }])
    });

    const section = await loadCard('coolify', { options: { hidden: ['a2', 'S1'] } });
    expect(section.apps.map((app) => app.name)).toEqual(['web']);
  });

  it('parses the hidden option defensively', () => {
    const defaults = coolifyCard.options.defaults({});
    expect(defaults).toEqual({ hidden: [] });
    expect(coolifyCard.options.parse({ hidden: [' a ', 'a', '', 7] }, defaults)).toEqual({ hidden: ['a'] });
    expect(coolifyCard.options.parse('junk', defaults)).toEqual({ hidden: [] });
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

    const section = await loadCard('coolify');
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

    expect((await loadCard('coolify')).status).toBe('ready');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://coolify.example.com/api/v1/applications?tag=homelab');
  });

  describe('with COOLIFY_TAG', () => {
    const applications = (): Response => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }]);
    /** As Coolify 4.2+ answers: the service list has every service, whatever the query, and no tags. */
    const services = (...uuids: string[]) => (): Response => Response.json(uuids.map((uuid) => ({ uuid, name: `service ${uuid}`, status: 'running' })));
    const tags = (...names: string[]) => (): Response => Response.json(names.map((name) => ({ uuid: `tag-${name}`, name })));

    beforeEach(() => {
      vi.stubEnv('COOLIFY_TAG', 'homelab');
      forgetServiceTags();
    });
    afterEach(() => vi.useRealTimers());

    it('remembers the tags for 5 minutes, also when another tag request fails', async () => {
      vi.useFakeTimers({ now: new Date('2026-06-15T09:00:00Z'), toFake: ['Date'] });
      const first = vi.fn(tags('homelab'));
      let second = (): Response => new Response('slow down', { status: 429 });
      mockFetch({
        '/api/v1/applications': applications,
        '/api/v1/services': services('s1', 's2'),
        '/api/v1/services/s1/tags': first,
        '/api/v1/services/s2/tags': async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          return second();
        }
      });

      expect((await loadCard('coolify')).message).toMatch(/HTTP 429/);
      second = tags();
      expect((await loadCard('coolify')).apps.map((app) => app.name)).toEqual(['service s1', 'web']);
      expect(first).toHaveBeenCalledTimes(1);

      vi.setSystemTime(new Date('2026-06-15T09:05:01Z'));
      await loadCard('coolify');
      expect(first).toHaveBeenCalledTimes(2);
    });

    it('lists only the services with the tag', async () => {
      mockFetch({
        '/api/v1/applications': applications,
        '/api/v1/services': services('s1', 's2', 's3', 's4'),
        '/api/v1/services/s1/tags': tags('other', 'homelab'),
        '/api/v1/services/s2/tags': tags(),
        '/api/v1/services/s3/tags': tags('homelab-old'),
        '/api/v1/services/s4/tags': () => Response.json({ message: 'Service not found.' }, { status: 404 })
      });

      const section = await loadCard('coolify');
      expect(section.status).toBe('ready');
      expect(section.apps.map((app) => app.name)).toEqual(['service s1', 'web']);
    });

    it('checks every service, a few at a time', async () => {
      const uuids = Array.from({ length: 30 }, (_, index) => `s${index}`);
      let running = 0;
      let most = 0;
      const slowTags = async (): Promise<Response> => {
        running += 1;
        most = Math.max(most, running);
        await new Promise((resolve) => setTimeout(resolve, 1));
        running -= 1;
        return tags('homelab')();
      };
      mockFetch({
        '/api/v1/applications': applications,
        '/api/v1/services': services(...uuids),
        ...Object.fromEntries(uuids.map((uuid) => [`/api/v1/services/${uuid}/tags`, slowTags]))
      });

      expect((await loadCard('coolify')).apps).toHaveLength(31);
      expect(most).toBeLessThanOrEqual(8);
    });

    it.each([
      ['Coolify is too old to list the tags', () => Response.json({ message: 'Not found.' }, { status: 404 }), /needs Coolify 4\.2/],
      ['a tag request fails', () => new Response('boom', { status: 500 }), /service tags request failed with HTTP 500/],
      ['the tag requests take too long', () => new Promise<Response>(() => undefined), /did not answer within 30ms/]
    ])('says that services are missing when %s', async (_label, respond, message) => {
      vi.stubEnv('COOLIFY_TIMEOUT_MS', '30');
      mockFetch({
        '/api/v1/applications': applications,
        '/api/v1/services': services('s1', 's2'),
        '/api/v1/services/s1/tags': tags('homelab'),
        '/api/v1/services/s2/tags': respond
      });

      const section = await loadCard('coolify');
      expect(section.status).toBe('error');
      expect(section.message).toMatch(/^Services are missing from this list\./);
      expect(section.message).toMatch(message);
      expect(section.apps.map((app) => app.name)).toEqual(['web']);
    });
  });

  it('shows applications and an error when the services endpoint fails', async () => {
    mockFetch({
      '/api/v1/applications': () => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }]),
      '/api/v1/services': () => new Response('boom', { status: 500 })
    });

    const section = await loadCard('coolify');
    expect(section).toMatchObject({
      status: 'error',
      message: 'Services are missing from this list. Coolify services request failed with HTTP 500.'
    });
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

    const section = await loadCard('coolify');
    expect(section.status).toBe('error');
    expect(section.message).toMatch(message);
    expect(JSON.stringify(section)).not.toContain(TOKEN);
    expect(JSON.stringify(section)).not.toContain('coolify.example.com');
  });

  it.each(['coolify.example.com', 'coolify.example.com:8000', '//coolify.example.com', 'ftp://coolify.example.com', 'https://'])(
    'says what is wrong with COOLIFY_API_URL=%s, and sends nothing',
    async (url) => {
      vi.stubEnv('COOLIFY_API_URL', url);
      const fetchMock = mockFetch({});

      const section = await loadCard('coolify');
      expect(section).toMatchObject({
        status: 'error',
        message: 'COOLIFY_API_URL is not a full address. It needs to start with http:// or https://.'
      });
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it('reports an unreachable host', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));

    const section = await loadCard('coolify');
    expect(section).toMatchObject({ status: 'error', message: 'Could not reach Coolify. Check COOLIFY_API_URL.' });
  });

  describe('COOLIFY_TIMEOUT_MS', () => {
    afterEach(() => vi.useRealTimers());

    const answerAfter = (delayMs: number): void => {
      vi.stubEnv('COOLIFY_INCLUDE_SERVICES', 'false');
      mockFetch({
        '/api/v1/applications': async () => {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          return Response.json([]);
        }
      });
    };

    it.each([
      ['15000', 14_000, undefined],
      ['15000', 16_000, 'Coolify did not answer within 15000ms.'],
      ['7999', 8_000, 'Coolify did not answer within 7999ms.'],
      ['99999999999', 29_000, undefined],
      ['99999999999', 31_000, 'Coolify did not answer within 30000ms.'],
      ['0', 4_000, undefined],
      ['-1', 6_000, 'Coolify did not answer within 5000ms.']
    ])('%s, with an answer after %i ms', async (timeout, delay, message) => {
      vi.useFakeTimers();
      vi.stubEnv('COOLIFY_TIMEOUT_MS', timeout);
      answerAfter(delay);

      const loading = loadCard('coolify');
      await vi.advanceTimersByTimeAsync(delay);
      const section = await loading;
      expect(section.message).toBe(message);
      expect(section.status).toBe(message ? 'error' : 'ready');
    });
  });

  it('times out slow requests', async () => {
    vi.stubEnv('COOLIFY_TIMEOUT_MS', '20');
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)));

    const section = await loadCard('coolify');
    expect(section).toMatchObject({ status: 'error', message: 'Coolify did not answer within 20ms.' });
  });

  it('lists the applications when the body of the services answer stalls', async () => {
    vi.stubEnv('COOLIFY_TIMEOUT_MS', '30');
    mockFetch({
      '/api/v1/applications': () => Response.json([{ uuid: 'a1', name: 'web', status: 'running' }]),
      '/api/v1/services': () => new Response(new ReadableStream())
    });

    const section = await loadCard('coolify');
    expect(section).toMatchObject({ status: 'error', message: 'Services are missing from this list. Coolify did not answer within 30ms.' });
    expect(section.apps.map((app) => app.name)).toEqual(['web']);
  });

  it('says that Coolify could not be reached when the connection is lost half way', async () => {
    const broken = (): Response => new Response(new ReadableStream({ start: (controller) => controller.error(new TypeError('terminated')) }));
    mockFetch({ '/api/v1/applications': broken, '/api/v1/services': () => Response.json([]) });

    expect((await loadCard('coolify')).message).toBe('Could not reach Coolify. Check COOLIFY_API_URL.');
  });

  describe('the server log', () => {
    const logged = (): string => JSON.stringify([vi.mocked(console.warn).mock.calls, vi.mocked(console.error).mock.calls]);
    const warnings = (): unknown[] => vi.mocked(console.warn).mock.calls.map(([line]) => line);

    it('says that the applications request failed, without the address, token or answer', async () => {
      mockFetch({
        '/api/v1/applications': () => new Response('answer-text', { status: 500 }),
        '/api/v1/services': () => Response.json([])
      });

      await loadCard('coolify');
      expect(warnings()).toEqual(['Coolify applications request failed: Coolify applications request failed with HTTP 500.']);
      expect(logged()).not.toMatch(/coolify\.example\.com|test-token-value|answer-text/);
    });

    it('gives the code of a failed connection, but not its message', async () => {
      const cause = Object.assign(new Error(`connect https://coolify.example.com ${TOKEN}`), { code: 'ECONNREFUSED' });
      vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed', { cause }))));

      await loadCard('coolify');
      const reason = 'Could not reach Coolify. Check COOLIFY_API_URL. (ECONNREFUSED)';
      expect(warnings()).toEqual([`Coolify applications request failed: ${reason}`, `Coolify services request failed: ${reason}`]);
      expect(logged()).not.toMatch(/coolify\.example\.com|test-token-value/);
    });
  });
});
