import type { ClientCardDefinition } from './types';

import { noOptions } from './options';

/** UK and Japan clocks, rendered in the browser. #33 makes the clocks an option. */
export const timeCard: ClientCardDefinition<'time'> = {
  id: 'time',
  source: 'client',
  title: 'Time',
  description: 'Clocks for several time zones',
  isConfigured: () => true,
  options: noOptions
};
