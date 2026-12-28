import type { SectionMeta } from '../../src/types/dashboard';

/**
 * An error whose message is safe to show in the browser: it must never contain tokens,
 * passwords, upstream URLs or response bodies.
 */
export class ServiceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ServiceError';
  }
}

export const errorMeta = (error: unknown, fallback: string): SectionMeta => {
  let message = fallback;
  if (error instanceof ServiceError) {
    message = error.message;
  } else if (process.env.DASHBOARD_DEBUG_ERRORS === 'true' && error instanceof Error && error.message) {
    message = error.message;
  }

  if (!(error instanceof ServiceError)) {
    console.error(error);
  }

  return {
    status: 'error',
    message,
    updatedAt: new Date().toISOString()
  };
};

export const readyMeta = (): SectionMeta => ({
  status: 'ready',
  updatedAt: new Date().toISOString()
});

/** The environment a card reads its configuration from: `process.env` in production, a plain object in tests. */
export type CardEnv = Readonly<Record<string, string | undefined>>;

/** A trimmed env value, or `undefined` when it is unset or blank. */
export const getEnv = (name: string, env: CardEnv): string | undefined => {
  const value = env[name]?.trim();
  return value ? value : undefined;
};

export const getEnvNumber = (name: string, fallback: number, env: CardEnv): number => {
  const value = getEnv(name, env);
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * The canonical IANA name of `value` (`europe/london` gives `Europe/London`), or `undefined` when it
 * is missing, too long or not a zone this runtime knows. Used for the `X-Time-Zone` header, so junk
 * values cannot create cache entries or upstream calls of their own.
 */
export const canonicalTimeZone = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.length > 64) {
    return undefined;
  }

  try {
    return new Intl.DateTimeFormat(undefined, { timeZone: trimmed }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

/** Thrown by `withTimeout`. The message is generic, so it is safe to show. */
export class TimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = 'TimeoutError';
  }
}

/**
 * Runs `run` with a signal that is aborted after `timeoutMs`, or as soon as `parent` aborts (for
 * example the card's own timeout in the registry), so upstream requests are cancelled too. Read the
 * response body inside `run`: `fetch` resolves at the headers, and the body can still stall.
 */
export const withTimeout = async <T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs = 8_000,
  parent?: AbortSignal
): Promise<T> => {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const onParentAbort = (): void => controller.abort(parent?.reason);
  const deadline = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      // First, so that the timeout is the error, not what the aborted request makes of it.
      reject(new TimeoutError(timeoutMs));
      controller.abort();
    }, timeoutMs);
    if (parent?.aborted) {
      onParentAbort();
      reject(new TimeoutError(timeoutMs));
    }
  });
  parent?.addEventListener('abort', onParentAbort, { once: true });

  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
    parent?.removeEventListener('abort', onParentAbort);
  }
};

export const ensureOk = async (response: Response, label: string): Promise<void> => {
  if (response.ok) {
    return;
  }

  const detail = await response.text().catch(() => '');
  throw new Error(`${label} failed with ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
};
