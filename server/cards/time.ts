import { defaultClocks, type Clock } from '../../src/types/cards';

import { cardOptionFields, isValidTimeZone } from '../../src/settings/option-fields';
import { optionFields } from './options';
import type { ClientCardDefinition } from './types';

const clockField = cardOptionFields.time.clocks;

const parseClocks = (value: unknown): Clock[] =>
  Array.isArray(value)
    ? value
        .flatMap((item): Clock[] => {
          const { label, timeZone } = optionFields(item);
          return typeof label === 'string' && label.trim() && typeof timeZone === 'string' && isValidTimeZone(timeZone.trim())
            ? [{ label: label.trim().slice(0, clockField.maxLabelLength), timeZone: timeZone.trim() }]
            : [];
        })
        .slice(0, clockField.max)
    : [];

/** Clocks for the time zones chosen in the settings (UK and Japan by default), rendered in the browser. */
export const timeCard: ClientCardDefinition<'time'> = {
  id: 'time',
  source: 'client',
  title: 'Time',
  description: 'Clocks for several time zones',
  isConfigured: () => true,
  options: {
    defaults: () => ({ clocks: defaultClocks.map((clock) => ({ ...clock })) }),
    parse: (raw, defaults) => {
      const clocks = parseClocks(optionFields(raw).clocks);
      return { clocks: clocks.length ? clocks : defaults.clocks };
    }
  }
};
