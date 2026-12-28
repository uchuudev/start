import { coolifyConfig, hideCoolifyApps, loadCoolify } from '../services/coolify';
import { ServiceError } from '../services/shared';
import { optionFields, stringListOption } from './options';
import type { ServerCardDefinition } from './types';

/** Applications and services deployed on Coolify, with their status. */
export const coolifyCard: ServerCardDefinition<'coolify'> = {
  id: 'coolify',
  source: 'server',
  title: 'Coolify',
  description: 'Applications and services on Coolify',
  isConfigured: (env) => coolifyConfig(env) !== undefined,
  options: {
    defaults: () => ({ hidden: [] }),
    parse: (raw, defaults) => ({ hidden: stringListOption(optionFields(raw).hidden, defaults.hidden) })
  },
  fetch: async ({ env, options, signal }) => {
    const config = coolifyConfig(env);
    if (!config) {
      throw new ServiceError('Coolify is not configured.');
    }
    const section = await loadCoolify(config, signal);
    return { ...section, apps: hideCoolifyApps(section.apps, options.hidden) };
  },
  fallback: (meta) => ({ ...meta, apps: [] }),
  errorMessage: 'Coolify applications are unavailable.',
  // Long enough for a request to use up its own timeout, which has the more helpful message.
  timeoutMs: (env) => Math.max(8_000, (coolifyConfig(env)?.timeoutMs ?? 0) + 1_000),
  cache: { ttlMs: 30_000, staleMs: 2 * 60_000 }
};
