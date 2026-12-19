import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceError } from '../../services/shared';
import { createRegistry, type RegistryCard } from '../registry';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

const noOptions = { defaults: () => ({}), parse: () => ({}) };

const serverCard = (id: string, overrides: Partial<RegistryCard> = {}): RegistryCard => ({
  id,
  title: id.toUpperCase(),
  description: `${id} card`,
  source: 'server',
  isConfigured: () => true,
  options: noOptions,
  fetch: async () => ({ status: 'ready', value: id }),
  fallback: (meta) => ({ ...meta, value: null }),
  errorMessage: `${id} is unavailable.`,
  timeoutMs: 50,
  cache: false,
  ...overrides
});

const clientCard: RegistryCard = {
  id: 'clock',
  title: 'Clock',
  description: 'Browser only',
  source: 'client',
  isConfigured: () => true,
  options: noOptions
};

const env = { TOKEN: 'secret-token-value' };

describe('createRegistry', () => {
  it('rejects duplicate ids and server cards without fetch', () => {
    expect(() => createRegistry([serverCard('a'), serverCard('a')])).toThrow(/Duplicate/);
    expect(() => createRegistry([serverCard('a', { fetch: undefined })])).toThrow(/fetch/);
  });

  it('lists every card in order with whether it is configured, and nothing from env', () => {
    const registry = createRegistry([
      clientCard,
      serverCard('on', { isConfigured: (e) => e.TOKEN !== undefined }),
      serverCard('off', { isConfigured: (e) => e.MISSING !== undefined }),
      serverCard('broken', {
        isConfigured: () => {
          throw new Error('boom');
        }
      })
    ]);

    const list = registry.list(env);
    expect(list).toEqual([
      { id: 'clock', title: 'Clock', description: 'Browser only', source: 'client', configured: true, defaultOptions: {} },
      { id: 'on', title: 'ON', description: 'on card', source: 'server', configured: true, defaultOptions: {} },
      { id: 'off', title: 'OFF', description: 'off card', source: 'server', configured: false, defaultOptions: {} },
      { id: 'broken', title: 'BROKEN', description: 'broken card', source: 'server', configured: false, defaultOptions: {} }
    ]);
    expect(JSON.stringify(list)).not.toContain('secret-token-value');
  });

  it('loads only configured server cards and says why others are missing', async () => {
    const fetchOff = vi.fn(async () => ({ status: 'ready' }));
    const registry = createRegistry([
      clientCard,
      serverCard('on'),
      serverCard('off', { isConfigured: () => false, fetch: fetchOff })
    ]);

    await expect(registry.load('on', { env })).resolves.toEqual({ status: 'ok', payload: { status: 'ready', value: 'on' } });
    await expect(registry.load('off', { env })).resolves.toEqual({ status: 'not-configured' });
    await expect(registry.load('clock', { env })).resolves.toEqual({ status: 'client-only' });
    await expect(registry.load('nope', { env })).resolves.toEqual({ status: 'not-found' });
    await expect(registry.load('constructor', { env })).resolves.toEqual({ status: 'not-found' });
    await expect(registry.load('__proto__', { env })).resolves.toEqual({ status: 'not-found' });
    await expect(registry.loadAll({ env })).resolves.toEqual({ on: { status: 'ready', value: 'on' } });
    expect(fetchOff).not.toHaveBeenCalled();
  });

  it('passes env, time zone, validated options and an abort signal to fetch', async () => {
    const fetchCard = vi.fn(async (_context: { env: unknown; options: unknown; timeZone?: string; signal: AbortSignal }) => ({ status: 'ready' }));
    const registry = createRegistry([
      serverCard('a', {
        fetch: fetchCard,
        options: {
          defaults: () => ({ days: 7 }),
          parse: (raw, defaults) => ({ days: typeof (raw as { days?: unknown }).days === 'number' ? (raw as { days: number }).days : (defaults as { days: number }).days })
        }
      })
    ]);

    await registry.load('a', { env, timeZone: 'Asia/Tokyo' });
    await registry.load('a', { env, options: { a: { days: 3 } } });
    await registry.load('a', { env, options: { a: { days: 'x' } } });

    expect(fetchCard.mock.calls.map(([context]) => context.options)).toEqual([{ days: 7 }, { days: 3 }, { days: 7 }]);
    const [first] = fetchCard.mock.calls[0] ?? [];
    expect(first?.env).toBe(env);
    expect(first?.timeZone).toBe('Asia/Tokyo');
    expect(first?.signal).toBeInstanceOf(AbortSignal);
  });

  it('turns a ServiceError into the fallback with its safe message', async () => {
    const registry = createRegistry([
      serverCard('a', {
        fetch: async () => {
          throw new ServiceError('Upstream rejected the token.');
        }
      })
    ]);

    await expect(registry.load('a', { env })).resolves.toMatchObject({
      status: 'ok',
      payload: { status: 'error', message: 'Upstream rejected the token.', value: null }
    });
  });

  it('hides unexpected error details unless DASHBOARD_DEBUG_ERRORS is on', async () => {
    const registry = createRegistry([
      serverCard('a', {
        fetch: async () => {
          throw new Error('GET https://internal.example.com?token=secret failed');
        }
      })
    ]);

    vi.stubEnv('DASHBOARD_DEBUG_ERRORS', '');
    const result = await registry.load('a', { env });
    expect(result).toMatchObject({ payload: { status: 'error', message: 'a is unavailable.' } });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('answers with the fallback when a card is slower than its timeout and aborts it', async () => {
    let signal: AbortSignal | undefined;
    const registry = createRegistry([
      serverCard('slow', {
        title: 'Slow',
        timeoutMs: 20,
        fetch: (context) => {
          signal = context.signal;
          return new Promise(() => undefined);
        }
      })
    ]);

    await expect(registry.load('slow', { env })).resolves.toMatchObject({
      payload: { status: 'error', message: 'Slow timed out.', value: null }
    });
    expect(signal?.aborted).toBe(true);
  });

  it('still answers when the fallback itself throws', async () => {
    const registry = createRegistry([
      serverCard('a', {
        fetch: async () => Promise.reject(new Error('x')),
        fallback: () => {
          throw new Error('fallback broke');
        }
      })
    ]);

    await expect(registry.load('a', { env })).resolves.toMatchObject({ payload: { status: 'error', message: 'a is unavailable.' } });
  });

  it('falls back to the defaults when options.parse throws, also in loadAll', async () => {
    const fetchCard = vi.fn(async (context: { options: unknown }) => ({ status: 'ready', options: context.options }));
    const registry = createRegistry([
      serverCard('a', {
        fetch: fetchCard,
        options: {
          defaults: () => ({ days: 7 }),
          parse: () => {
            throw new Error('bad options');
          }
        }
      }),
      serverCard('b')
    ]);

    await expect(registry.load('a', { env, options: { a: { days: 3 } } })).resolves.toMatchObject({ payload: { options: { days: 7 } } });
    await expect(registry.loadAll({ env, options: { a: { days: 3 } } })).resolves.toMatchObject({
      a: { status: 'ready', options: { days: 7 } },
      b: { status: 'ready', value: 'b' }
    });
  });

  it('gives the fallback instead of rejecting when options.defaults throws', async () => {
    const registry = createRegistry([
      serverCard('a', {
        options: {
          defaults: () => {
            throw new Error('bad env');
          },
          parse: () => ({})
        }
      }),
      serverCard('b')
    ]);

    await expect(registry.loadAll({ env })).resolves.toMatchObject({ a: { status: 'error', value: null }, b: { status: 'ready' } });
  });

  it('canonicalises the time zone and drops invalid ones', async () => {
    const fetchCard = vi.fn(async (context: { timeZone?: string }) => ({ status: 'ready', zone: context.timeZone }));
    const registry = createRegistry([
      serverCard('tz', { fetch: fetchCard, cache: { ttlMs: 60_000, staleMs: 0 }, varyByTimeZone: true })
    ]);

    await registry.load('tz', { env, timeZone: 'Europe/London' });
    await expect(registry.load('tz', { env, timeZone: 'europe/london' })).resolves.toMatchObject({ payload: { zone: 'Europe/London' } });
    expect(fetchCard).toHaveBeenCalledTimes(1);

    // Junk zones all share the "no zone" entry: one upstream call, not one per value.
    for (const junk of ['Not/AZone', 'x'.repeat(500), '../etc', '']) {
      await expect(registry.load('tz', { env, timeZone: junk })).resolves.toMatchObject({ payload: { zone: undefined } });
    }
    expect(fetchCard).toHaveBeenCalledTimes(2);
  });

  it('one failing card does not affect the others in loadAll', async () => {
    const registry = createRegistry([
      serverCard('ok'),
      serverCard('bad', { fetch: async () => Promise.reject(new ServiceError('Bad card.')) })
    ]);

    await expect(registry.loadAll({ env })).resolves.toEqual({
      ok: { status: 'ready', value: 'ok' },
      bad: expect.objectContaining({ status: 'error', message: 'Bad card.' })
    });
  });

  it('leaves skipped (hidden) cards out of loadAll but still loads them one by one', async () => {
    const fetchHidden = vi.fn(async () => ({ status: 'ready' }));
    const registry = createRegistry([serverCard('shown'), serverCard('hidden', { fetch: fetchHidden })]);

    await expect(registry.loadAll({ env, skip: new Set(['hidden']) })).resolves.toEqual({ shown: { status: 'ready', value: 'shown' } });
    expect(fetchHidden).not.toHaveBeenCalled();
    await expect(registry.load('hidden', { env, skip: new Set(['hidden']) })).resolves.toMatchObject({ status: 'ok' });
  });

  describe('caching', () => {
    it('caches per card and per options, but not across time zones only when asked', async () => {
      const fetchCard = vi.fn(async (context: { timeZone?: string }) => ({ status: 'ready', zone: context.timeZone }));
      const registry = createRegistry([
        serverCard('a', { fetch: fetchCard, cache: { ttlMs: 60_000, staleMs: 0 } }),
        serverCard('tz', { fetch: fetchCard, cache: { ttlMs: 60_000, staleMs: 0 }, varyByTimeZone: true })
      ]);

      await registry.load('a', { env, timeZone: 'Europe/London' });
      await registry.load('a', { env, timeZone: 'Asia/Tokyo' });
      expect(fetchCard).toHaveBeenCalledTimes(1);

      await registry.load('tz', { env, timeZone: 'Europe/London' });
      await registry.load('tz', { env, timeZone: 'Asia/Tokyo' });
      await expect(registry.load('tz', { env, timeZone: 'Asia/Tokyo' })).resolves.toMatchObject({ payload: { zone: 'Asia/Tokyo' } });
      expect(fetchCard).toHaveBeenCalledTimes(3);

      registry.clearCache();
      await registry.load('a', { env });
      expect(fetchCard).toHaveBeenCalledTimes(4);
    });

    it('never caches errors, timeouts or error payloads', async () => {
      const fetchCard = vi
        .fn<() => Promise<unknown>>()
        .mockRejectedValueOnce(new ServiceError('down'))
        .mockResolvedValueOnce({ status: 'error', message: 'partial' })
        .mockResolvedValue({ status: 'ready' });
      const registry = createRegistry([serverCard('a', { fetch: fetchCard, cache: { ttlMs: 60_000, staleMs: 60_000 } })]);

      await expect(registry.load('a', { env })).resolves.toMatchObject({ payload: { status: 'error', message: 'down' } });
      await expect(registry.load('a', { env })).resolves.toMatchObject({ payload: { status: 'error', message: 'partial' } });
      await expect(registry.load('a', { env })).resolves.toMatchObject({ payload: { status: 'ready' } });
      await expect(registry.load('a', { env })).resolves.toMatchObject({ payload: { status: 'ready' } });
      expect(fetchCard).toHaveBeenCalledTimes(3);
    });

    it('does not cache cards with cache: false', async () => {
      const fetchCard = vi.fn(async () => ({ status: 'ready' }));
      const registry = createRegistry([serverCard('live', { fetch: fetchCard, cache: false })]);

      await registry.load('live', { env });
      await registry.load('live', { env });
      expect(fetchCard).toHaveBeenCalledTimes(2);
    });
  });
});
