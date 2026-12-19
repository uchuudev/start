/**
 * A small in-memory cache with stale-while-revalidate, used by the card registry.
 *
 * - A value younger than `ttlMs` is fresh and served as is.
 * - A value older than `ttlMs` but younger than `ttlMs + staleMs` is served at once while a
 *   single background load replaces it. If that load fails, the old value stays until it is too old.
 * - Older values are dropped and the caller waits for a new load.
 * - Failed loads are never cached, and neither are values `cacheable` rejects (error payloads).
 * - Concurrent requests for the same key share one load.
 *
 * Loads must settle on their own (the registry wraps them in a timeout), or a key stays in flight.
 */

export type CachePolicy = {
  /** How long a value is fresh. */
  ttlMs: number;
  /** How long after `ttlMs` a value may still be served while it is reloaded. */
  staleMs: number;
};

type Entry = {
  value: unknown;
  storedAt: number;
};

export type CardCache = {
  get: <T>(key: string, policy: CachePolicy, load: () => Promise<T>, cacheable?: (value: T) => boolean) => Promise<T>;
  clear: () => void;
  readonly size: number;
};

type CardCacheOptions = {
  now?: () => number;
  /** Oldest entries are evicted beyond this (keys vary by time zone and options). */
  maxEntries?: number;
  /** Called when a background reload fails; the stale value is kept. */
  onBackgroundError?: (key: string, error: unknown) => void;
};

export const createCardCache = ({
  now = Date.now,
  maxEntries = 200,
  onBackgroundError = (key) => console.warn(`Background refresh of ${key} failed; serving the cached value.`)
}: CardCacheOptions = {}): CardCache => {
  const entries = new Map<string, Entry>();
  const inFlight = new Map<string, Promise<unknown>>();

  const store = (key: string, value: unknown): void => {
    entries.delete(key);
    entries.set(key, { value, storedAt: now() });
    while (entries.size > maxEntries) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      entries.delete(oldest);
    }
  };

  const reload = <T>(key: string, load: () => Promise<T>, cacheable: (value: T) => boolean): Promise<T> => {
    const running = inFlight.get(key);
    if (running) {
      return running as Promise<T>;
    }

    const promise = (async (): Promise<T> => {
      try {
        const value = await load();
        if (cacheable(value)) {
          store(key, value);
        }
        return value;
      } finally {
        inFlight.delete(key);
      }
    })();
    inFlight.set(key, promise);
    return promise;
  };

  return {
    get: async <T>(key: string, policy: CachePolicy, load: () => Promise<T>, cacheable: (value: T) => boolean = () => true): Promise<T> => {
      const entry = entries.get(key);
      if (entry) {
        const age = now() - entry.storedAt;
        if (age < policy.ttlMs) {
          return entry.value as T;
        }

        if (age < policy.ttlMs + policy.staleMs) {
          reload(key, load, cacheable).catch((error: unknown) => onBackgroundError(key, error));
          return entry.value as T;
        }

        entries.delete(key);
      }

      return reload(key, load, cacheable);
    },
    clear: (): void => {
      entries.clear();
      inFlight.clear();
    },
    get size(): number {
      return entries.size;
    }
  };
};
