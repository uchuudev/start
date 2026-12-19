import type { SettingsDocument, SettingsErrorResponse, SettingsResponse, SettingsStorageStatus } from '@/settings';

/** A settings response with the server's `ETag` for it (sent back as `If-Match` on the next save). */
export type SettingsReply = SettingsResponse & { etag?: string };

/** A failed settings request, with the server's message (safe to show) and storage status when it sent one. */
export class SettingsRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly storage?: SettingsStorageStatus,
    /** On `409`: the settings as they are now on the server. */
    readonly current?: SettingsReply
  ) {
    super(message);
    this.name = 'SettingsRequestError';
  }
}

const request = async (init?: RequestInit): Promise<SettingsReply> => {
  let response: Response;
  try {
    response = await fetch('/api/settings', { ...init, headers: { Accept: 'application/json', ...init?.headers } });
  } catch {
    throw new SettingsRequestError('The server could not be reached.', 0);
  }

  const body = (await response.json().catch(() => null)) as SettingsResponse | SettingsErrorResponse | null;
  const etag = response.headers.get('ETag') ?? undefined;
  if (!response.ok || !body || !('settings' in body) || 'error' in body) {
    const error = body && 'error' in body ? body : undefined;
    const current = response.status === 409 && error?.settings && error.storage ? { settings: error.settings, storage: error.storage, etag } : undefined;
    throw new SettingsRequestError(error?.error ?? `Settings request failed with ${response.status}.`, response.status, error?.storage, current);
  }
  return { ...body, etag };
};

/** `GET /api/settings`. */
export const fetchSettings = (): Promise<SettingsReply> => request();

/**
 * `PUT /api/settings`: saves the whole document and returns it as stored. With `etag` the server
 * refuses (`409`, `SettingsRequestError.current`) when the settings changed since.
 */
export const putSettings = (settings: SettingsDocument, etag?: string): Promise<SettingsReply> =>
  request({
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(etag ? { 'If-Match': etag } : {}) },
    body: JSON.stringify(settings)
  });
