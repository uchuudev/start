import type { SettingsDocument, SettingsErrorResponse, SettingsResponse, SettingsStorageStatus } from '@/settings';

/** A failed settings request, with the server's message (safe to show) and storage status when it sent one. */
export class SettingsRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly storage?: SettingsStorageStatus
  ) {
    super(message);
    this.name = 'SettingsRequestError';
  }
}

const request = async (init?: RequestInit): Promise<SettingsResponse> => {
  let response: Response;
  try {
    response = await fetch('/api/settings', { ...init, headers: { Accept: 'application/json', ...init?.headers } });
  } catch {
    throw new SettingsRequestError('The server could not be reached.', 0);
  }

  const body = (await response.json().catch(() => null)) as SettingsResponse | SettingsErrorResponse | null;
  if (!response.ok || !body || !('settings' in body)) {
    const error = body && 'error' in body ? body : undefined;
    throw new SettingsRequestError(error?.error ?? `Settings request failed with ${response.status}.`, response.status, error?.storage);
  }
  return body;
};

/** `GET /api/settings`. */
export const fetchSettings = (): Promise<SettingsResponse> => request();

/** `PUT /api/settings`: saves the whole document and returns it as stored. */
export const putSettings = (settings: SettingsDocument): Promise<SettingsResponse> =>
  request({
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
