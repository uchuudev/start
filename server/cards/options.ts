import type { NoOptions } from '../../src/types/cards';

import type { CardOptionsSpec } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** For cards without options: always `{}`. */
export const noOptions: CardOptionsSpec<NoOptions> = {
  defaults: () => ({}),
  parse: () => ({})
};

/** The object form of raw options, or `{}` for anything else, so `parse` can read fields safely. */
export const optionFields = (raw: unknown): Record<string, unknown> => (isRecord(raw) ? raw : {});

/** A whole number within `[min, max]`, or `fallback`. */
export const intOption = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;

/** Up to `max` unique non-blank strings (trimmed, at most 200 characters each), or `fallback` if `value` is not a list. */
export const stringListOption = (value: unknown, fallback: string[], max = 100): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter((item) => item && item.length <= 200))].slice(0, max)
    : fallback;
