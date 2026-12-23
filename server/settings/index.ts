import path from 'node:path';

import { getEnv, type CardEnv } from '../services/shared';
import { createSettingsStore, type SettingsStore } from './store';

export { createSettingsStore, SettingsConflictError, settingsEtag, SettingsStorageError, type SettingsStore } from './store';
export { checkRequestHost, checkWriteRequest, handleSettingsRequest, isAllowedHost, parseAllowedHosts, readJsonBody } from './http';

/** `DATA_DIR`, resolved against the working directory; `./data` by default. */
export const dataDirFromEnv = (env: CardEnv): string => path.resolve(getEnv('DATA_DIR', env) ?? 'data');

let store: SettingsStore | undefined;

/** The store for `DATA_DIR`, created on first use (after Vite has loaded `.env`). */
export const getSettingsStore = (): SettingsStore => {
  store ??= createSettingsStore({ dataDir: dataDirFromEnv(process.env) });
  return store;
};
