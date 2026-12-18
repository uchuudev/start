import { describe, expect, it, vi } from 'vitest';

import { createCardCache } from '../cache';

const policy = { ttlMs: 1_000, staleMs: 5_000 };

const setup = () => {
  let now = 0;
  const onBackgroundError = vi.fn();
  const cache = createCardCache({ now: () => now, onBackgroundError });
  return { cache, onBackgroundError, advance: (ms: number) => (now += ms) };
};

/** A load whose resolution the test controls. */
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('card cache', () => {
  it('serves a fresh value without loading again', async () => {
    const { cache, advance } = setup();
    const load = vi.fn(async () => 'a');

    await expect(cache.get('k', policy, load)).resolves.toBe('a');
    advance(999);
    await expect(cache.get('k', policy, load)).resolves.toBe('a');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('serves a stale value at once and refreshes it in the background', async () => {
    const { cache, advance } = setup();
    await cache.get('k', policy, async () => 'old');
    advance(2_000);

    const next = deferred<string>();
    const load = vi.fn(() => next.promise);
    await expect(cache.get('k', policy, load)).resolves.toBe('old');
    // A second request while the refresh runs does not start another one.
    await expect(cache.get('k', policy, load)).resolves.toBe('old');
    expect(load).toHaveBeenCalledTimes(1);

    next.resolve('new');
    await next.promise;
    await Promise.resolve();
    await expect(cache.get('k', policy, load)).resolves.toBe('new');
  });

  it('keeps the stale value when the background refresh fails', async () => {
    const { cache, advance, onBackgroundError } = setup();
    await cache.get('k', policy, async () => 'old');
    advance(2_000);

    await expect(cache.get('k', policy, async () => Promise.reject(new Error('down')))).resolves.toBe('old');
    await vi.waitFor(() => expect(onBackgroundError).toHaveBeenCalledWith('k', expect.any(Error)));
    await expect(cache.get('k', policy, async () => 'unused-while-fresh-or-stale')).resolves.toBe('old');
  });

  it('never serves a value older than ttl + stale', async () => {
    const { cache, advance } = setup();
    await cache.get('k', policy, async () => 'old');
    advance(6_000);

    await expect(cache.get('k', policy, async () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(cache.size).toBe(0);
  });

  it('does not cache failures, so the next request tries again', async () => {
    const { cache } = setup();
    await expect(cache.get('k', policy, async () => Promise.reject(new Error('down')))).rejects.toThrow('down');

    const load = vi.fn(async () => 'ok');
    await expect(cache.get('k', policy, load)).resolves.toBe('ok');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache values that cacheable rejects', async () => {
    const { cache } = setup();
    const load = vi.fn(async () => ({ status: 'error' }));
    const cacheable = (value: { status: string }): boolean => value.status !== 'error';

    await cache.get('k', policy, load, cacheable);
    await cache.get('k', policy, load, cacheable);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shares one load between concurrent cold requests', async () => {
    const { cache } = setup();
    const next = deferred<string>();
    const load = vi.fn(() => next.promise);

    const both = Promise.all([cache.get('k', policy, load), cache.get('k', policy, load)]);
    next.resolve('v');
    await expect(both).resolves.toEqual(['v', 'v']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps keys apart and evicts the oldest beyond maxEntries', async () => {
    const cache = createCardCache({ maxEntries: 2 });
    await cache.get('a', policy, async () => 1);
    await cache.get('b', policy, async () => 2);
    await cache.get('c', policy, async () => 3);
    expect(cache.size).toBe(2);

    const load = vi.fn(async () => 10);
    await expect(cache.get('a', policy, load)).resolves.toBe(10);
    await expect(cache.get('c', policy, load)).resolves.toBe(3);
  });

  it('clear drops everything', async () => {
    const { cache } = setup();
    await cache.get('k', policy, async () => 'a');
    cache.clear();
    await expect(cache.get('k', policy, async () => 'b')).resolves.toBe('b');
  });
});
