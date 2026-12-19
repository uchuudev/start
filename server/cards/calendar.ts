import { calendarConfig, calendarDefaults, loadCalendar } from '../services/fastmail';
import { ServiceError } from '../services/shared';
import { intOption, optionFields } from './options';
import type { ServerCardDefinition } from './types';

/** Next events from one or more CalDAV calendars (Fastmail or any CalDAV server). */
export const calendarCard: ServerCardDefinition<'calendar'> = {
  id: 'calendar',
  source: 'server',
  title: 'Calendar',
  description: 'Next events from your CalDAV calendars',
  isConfigured: (env) => calendarConfig(env) !== undefined,
  options: {
    defaults: calendarDefaults,
    parse: (raw, defaults) => {
      const fields = optionFields(raw);
      return {
        lookAheadDays: intOption(fields.lookAheadDays, defaults.lookAheadDays, 1, 366),
        limit: intOption(fields.limit, defaults.limit, 1, 50)
      };
    }
  },
  fetch: async ({ env, options, timeZone, signal }) => {
    const config = calendarConfig(env);
    if (!config) {
      throw new ServiceError('The calendar is not configured.');
    }
    return loadCalendar(config, options, timeZone, signal);
  },
  fallback: (meta) => ({ ...meta, events: [] }),
  errorMessage: 'Fastmail calendar is unavailable.',
  // CalDAV REPORTs can be slow; each request itself times out after 12s.
  timeoutMs: 15_000,
  cache: { ttlMs: 90_000, staleMs: 10 * 60_000 },
  // Event times of floating and TZID events are resolved in the browser's zone.
  varyByTimeZone: true
};
