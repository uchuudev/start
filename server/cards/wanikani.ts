import { getEnv, ServiceError } from '../services/shared';
import { loadWanikani } from '../services/wanikani';
import { noOptions } from './options';
import type { ServerCardDefinition } from './types';

/** Reviews and lessons due on WaniKani. */
export const wanikaniCard: ServerCardDefinition<'wanikani'> = {
  id: 'wanikani',
  source: 'server',
  title: 'WaniKani',
  description: 'Reviews and lessons due',
  isConfigured: (env) => getEnv('WANIKANI_API_TOKEN', env) !== undefined,
  options: noOptions,
  fetch: async ({ env, signal }) => {
    const token = getEnv('WANIKANI_API_TOKEN', env);
    if (!token) {
      throw new ServiceError('WaniKani is not configured.');
    }
    return loadWanikani(token, Date.now(), signal);
  },
  fallback: (meta) => ({ ...meta, reviewsAvailable: 0, lessonsAvailable: 0, upcomingReviews: [] }),
  errorMessage: 'WaniKani summary is unavailable.',
  timeoutMs: 8_000,
  cache: { ttlMs: 60_000, staleMs: 5 * 60_000 }
};
