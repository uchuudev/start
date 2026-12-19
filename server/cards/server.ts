import { basicSystem, getSystem } from '../services/system';
import { noOptions } from './options';
import type { ServerCardDefinition } from './types';

/** CPU, memory, disk, load and temperature of the host the server runs on. */
export const serverCard: ServerCardDefinition<'server'> = {
  id: 'server',
  source: 'server',
  title: 'Server',
  description: 'CPU, memory, disk and temperature of this host',
  isConfigured: () => true,
  options: noOptions,
  fetch: ({ env }) => getSystem(env),
  fallback: (meta) => basicSystem(meta),
  errorMessage: 'System metrics are unavailable.',
  timeoutMs: 8_000,
  // Live metrics: never cached.
  cache: false
};
