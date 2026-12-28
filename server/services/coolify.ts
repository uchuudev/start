import type { CoolifyApp, CoolifyAppState, CoolifySection } from '../../src/types/dashboard';

import { errorMeta, getEnv, getEnvNumber, readyMeta, ServiceError, TimeoutError, withTimeout, type CardEnv } from './shared';

export type CoolifyConfig = {
  baseUrl: string;
  token: string;
  tag?: string;
  timeoutMs: number;
  includeServices: boolean;
};

export const normalizeBaseUrl = (raw: string): string => {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (/\/api\/v1$/.test(trimmed)) {
    return trimmed;
  }

  return /\/api$/.test(trimmed) ? `${trimmed}/v1` : `${trimmed}/api/v1`;
};

const isHttpUrl = (value: string): boolean => /^https?:\/\/[^/]/i.test(value) && URL.canParse(value);

const firstUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value.trim()) {
    return undefined;
  }

  const candidate = value
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .find(Boolean);
  if (!candidate) {
    return undefined;
  }

  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

// Coolify reports statuses such as "running:healthy", "running:unknown", "exited:unhealthy",
// "restarting", "degraded:unhealthy" or plain "exited".
export const parseCoolifyStatus = (raw: unknown): { status: string; health?: string; state: CoolifyAppState } => {
  const value = typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : 'unknown';
  const [status = 'unknown', health] = value.split(/[:(]/).map((part) => part.replace(/\)$/, '').trim());

  let state: CoolifyAppState = 'unknown';
  if (/^(running|healthy)$/.test(status)) {
    state = health === 'unhealthy' ? 'degraded' : 'up';
  } else if (/^(degraded|restarting|starting|deploying|in_progress|queued)$/.test(status)) {
    state = 'degraded';
  } else if (/^(exited|stopped|failed|error|dead|removing)$/.test(status)) {
    state = 'down';
  }

  return { status, health: health && health !== 'unknown' ? health : undefined, state };
};

const faviconFor = (url: string | undefined): string | undefined => {
  if (!url) {
    return undefined;
  }

  try {
    // Loaded directly by the browser from the app itself; no third-party favicon service.
    return new URL('/favicon.ico', url).toString();
  } catch {
    return undefined;
  }
};

const stringOrUndefined = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

export const mapCoolifyResource = (value: Record<string, unknown>, kind: CoolifyApp['kind']): CoolifyApp => {
  const url = firstUrl(value.fqdn) ?? firstUrl(value.domains) ?? firstUrl(value.url);
  const id = String(value.uuid ?? value.id ?? value.name ?? crypto.randomUUID());
  const name = stringOrUndefined(value.name) ?? stringOrUndefined(value.description) ?? id;
  const { status, health, state } = parseCoolifyStatus(value.status);

  return {
    id: `${kind}:${id}`,
    kind,
    name,
    status,
    health,
    state,
    url,
    branch: kind === 'application' ? stringOrUndefined(value.git_branch) : undefined,
    updatedAt: stringOrUndefined(value.updated_at),
    faviconUrl: faviconFor(url)
  };
};

const toCollection = (payload: unknown): Record<string, unknown>[] => {
  const collection = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown } | null)?.data)
      ? (payload as { data: unknown[] }).data
      : undefined;

  if (!collection) {
    throw new ServiceError('Coolify returned an unexpected response. Check that COOLIFY_API_URL points at your Coolify instance.');
  }

  return collection.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
};

const timeoutError = (config: CoolifyConfig, cause: unknown): ServiceError =>
  new ServiceError(`Coolify did not answer within ${config.timeoutMs}ms.`, { cause });

/** Sends one request and reads its answer with `read`, all within `timeoutMs`. */
const requestCoolify = async <T>(
  config: CoolifyConfig,
  path: string,
  read: (response: Response) => Promise<T>,
  parent?: AbortSignal
): Promise<T> => {
  try {
    return await withTimeout(
      async (signal) => {
        const response = await fetch(`${config.baseUrl}/${path}`, {
          signal,
          // A redirect (for example http -> https) would make fetch drop the Authorization header,
          // which Coolify then reports as a confusing 401. Surface it instead of following it.
          redirect: 'manual',
          headers: {
            Authorization: `Bearer ${config.token}`,
            Accept: 'application/json'
          }
        });
        await checkAnswer(response);
        return read(response);
      },
      config.timeoutMs,
      parent
    );
  } catch (error) {
    if (error instanceof ServiceError) {
      throw error;
    }
    if (error instanceof TimeoutError) {
      throw timeoutError(config, error);
    }

    throw new ServiceError('Could not reach Coolify. Check COOLIFY_API_URL.', { cause: error });
  }
};

/** Throws for answers that mean the same for every request: a redirect or a refused token. */
const checkAnswer = async (response: Response): Promise<void> => {
  if (response.status >= 300 && response.status < 400) {
    throw new ServiceError(
      `Coolify redirected the API request (HTTP ${response.status}). Set COOLIFY_API_URL to the final URL, for example https:// instead of http://.`
    );
  }

  if (response.status === 401 || response.status === 403) {
    const body = (await response.text().catch(() => '')).toLowerCase();
    if (body.includes('api is disabled') || body.includes('not allowed to access the api')) {
      throw new ServiceError('The Coolify API is disabled. Enable it under Settings > Advanced in Coolify.');
    }

    throw new ServiceError(
      `Coolify rejected the API token (HTTP ${response.status}). Check COOLIFY_API_TOKEN and that it has read access.`
    );
  }
};

const readCollection = async (response: Response, resource: string): Promise<Record<string, unknown>[]> => {
  if (!response.ok) {
    throw new ServiceError(`Coolify ${resource} request failed with HTTP ${response.status}.`);
  }

  // Outside the try: a connection lost half way is not a wrong answer.
  const text = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch (error) {
    throw new ServiceError('Coolify returned a non-JSON response. Check that COOLIFY_API_URL points at your Coolify instance.', {
      cause: error
    });
  }
  return toCollection(payload);
};

const requestApplications = (config: CoolifyConfig, signal?: AbortSignal): Promise<Record<string, unknown>[]> => {
  const query = config.tag ? `?${new URLSearchParams({ tag: config.tag })}` : '';
  return requestCoolify(config, `applications${query}`, (response) => readCollection(response, 'applications'), signal);
};

/** Coolify stores tag names in lower case and compares them exactly for applications, so this does too. */
const hasTag = (config: CoolifyConfig, service: Record<string, unknown>, signal: AbortSignal): Promise<boolean> => {
  const uuid = encodeURIComponent(String(service.uuid));
  return requestCoolify(
    config,
    `services/${uuid}/tags`,
    async (response) => {
      if (response.status === 404) {
        const { message } = (await response.json().catch(() => ({}))) as { message?: unknown };
        if (message === 'Service not found.') {
          // Deleted since the list was made.
          return false;
        }
        throw new ServiceError('COOLIFY_TAG needs Coolify 4.2 or newer to filter services.');
      }
      return (await readCollection(response, 'service tags')).some((tag) => tag.name === config.tag);
    },
    signal
  );
};

const maxTagRequests = 8;

/** Which services have the tag, remembered for a while: Coolify allows 200 requests a minute by default. */
const tagMemoryMs = 5 * 60_000;
const tagMemory = new Map<string, { tagged: boolean; until: number }>();
export const forgetServiceTags = (): void => tagMemory.clear();

const hasTagRemembered = async (config: CoolifyConfig, service: Record<string, unknown>, signal: AbortSignal): Promise<boolean> => {
  const key = JSON.stringify([config.baseUrl, config.tag, service.uuid]);
  const known = tagMemory.get(key);
  if (known && known.until > Date.now()) {
    return known.tagged;
  }
  const tagged = await hasTag(config, service, signal);
  tagMemory.set(key, { tagged, until: Date.now() + tagMemoryMs });
  return tagged;
};

/** Coolify's service list ignores `tag` and does not include the tags, so they are asked for one service at a time. */
const requestServices = async (config: CoolifyConfig, signal: AbortSignal): Promise<Record<string, unknown>[]> => {
  const services = await requestCoolify(config, 'services', (response) => readCollection(response, 'services'), signal);
  if (!config.tag) {
    return services;
  }

  for (const [key, { until }] of tagMemory) {
    if (until <= Date.now()) {
      tagMemory.delete(key);
    }
  }
  const tagged: boolean[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < services.length) {
      const index = next;
      next += 1;
      tagged[index] = await hasTagRemembered(config, services[index] as Record<string, unknown>, signal);
    }
  };
  await Promise.all(Array.from({ length: maxTagRequests }, worker));
  return services.filter((_, index) => tagged[index]);
};

/** All service requests together get one `timeoutMs`, so slow ones cannot use up the time of the whole card. */
const loadServices = async (config: CoolifyConfig, parent?: AbortSignal): Promise<Record<string, unknown>[]> => {
  const stop = new AbortController();
  try {
    return await withTimeout(
      (signal) => requestServices(config, AbortSignal.any([signal, stop.signal])),
      config.timeoutMs,
      parent
    );
  } catch (error) {
    throw error instanceof TimeoutError ? timeoutError(config, error) : error;
  } finally {
    // After one failure the other requests are of no use.
    stop.abort();
  }
};

/** The system's code for a failed connection, such as `ECONNREFUSED`. Error messages can contain the address, so they are not used. */
const connectionCode = (error: unknown): string | undefined => {
  for (let cause = error, depth = 0; cause instanceof Error && depth < 5; cause = cause.cause, depth += 1) {
    const { code } = cause as { code?: unknown };
    if (typeof code === 'string' && /^\w{1,60}$/.test(code)) {
      return code;
    }
  }
  return undefined;
};

/** Logs a failed request. Only a `ServiceError` message is safe: it has no URLs, tokens or response bodies. */
const logFailure = (what: string, error: unknown): void => {
  const reason = error instanceof ServiceError ? error.message : 'Unexpected error.';
  const code = connectionCode(error);
  console.warn(`Coolify ${what} request failed: ${reason}${code ? ` (${code})` : ''}`);
};

const stateOrder: Record<CoolifyAppState, number> = { down: 0, degraded: 1, unknown: 2, up: 3 };

export const sortCoolifyApps = (apps: CoolifyApp[]): CoolifyApp[] =>
  [...apps].sort((left, right) => stateOrder[left.state] - stateOrder[right.state] || left.name.localeCompare(right.name));

/** Longest `COOLIFY_TIMEOUT_MS`: well under the minute after which the page asks again and drops older answers. */
export const maxCoolifyTimeoutMs = 30_000;

/** `COOLIFY_TIMEOUT_MS`; the default when it is unset or not above 0. */
const timeoutFromEnv = (env: CardEnv): number => {
  const timeoutMs = getEnvNumber('COOLIFY_TIMEOUT_MS', 5_000, env);
  return timeoutMs > 0 ? Math.min(timeoutMs, maxCoolifyTimeoutMs) : 5_000;
};

/** Coolify settings from env, or `undefined` when the URL or token is missing. */
export const coolifyConfig = (env: CardEnv): CoolifyConfig | undefined => {
  const rawUrl = getEnv('COOLIFY_API_URL', env);
  const token = getEnv('COOLIFY_API_TOKEN', env);

  if (!rawUrl || !token) {
    return undefined;
  }

  return {
    baseUrl: normalizeBaseUrl(rawUrl),
    token,
    tag: getEnv('COOLIFY_TAG', env),
    timeoutMs: timeoutFromEnv(env),
    includeServices: getEnv('COOLIFY_INCLUDE_SERVICES', env) !== 'false'
  };
};

/** Drops apps whose name or uuid is in `hidden` (case-insensitive). */
export const hideCoolifyApps = (apps: CoolifyApp[], hidden: readonly string[]): CoolifyApp[] => {
  const keys = new Set(hidden.map((key) => key.trim().toLowerCase()).filter(Boolean));
  // `app.id` is "<kind>:<uuid>".
  const uuid = (app: CoolifyApp): string => app.id.slice(app.id.indexOf(':') + 1).toLowerCase();
  return keys.size ? apps.filter((app) => !keys.has(app.name.toLowerCase()) && !keys.has(uuid(app))) : apps;
};

/**
 * Lists applications (and services) from Coolify. Throws a `ServiceError` when the applications
 * fail; when only the services fail, the applications are returned with an error status and message.
 */
export const loadCoolify = async (config: CoolifyConfig, signal?: AbortSignal): Promise<CoolifySection> => {
  if (!isHttpUrl(config.baseUrl)) {
    throw new ServiceError('COOLIFY_API_URL is not a full address. It needs to start with http:// or https://.');
  }

  let meta = readyMeta();
  const [applications, services] = await Promise.all([
    requestApplications(config, signal).catch((error: unknown) => {
      logFailure('applications', error);
      throw error;
    }),
    // Services are optional: older Coolify versions or tokens without access should not hide applications.
    config.includeServices
      ? loadServices(config, signal).catch((error: unknown) => {
          logFailure('services', error);
          const failure = errorMeta(error, 'The Coolify services request failed.');
          meta = { ...failure, message: `Services are missing from this list. ${failure.message}` };
          return [];
        })
      : Promise.resolve([])
  ]);

  return {
    ...meta,
    apps: sortCoolifyApps([
      ...applications.map((item) => mapCoolifyResource(item, 'application')),
      ...services.map((item) => mapCoolifyResource(item, 'service'))
    ])
  };
};
