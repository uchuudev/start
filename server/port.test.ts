import { expect, it } from 'vitest';

import { portFromEnv } from './port';

it.each([
  [undefined, 3000],
  ['', 3000],
  ['  ', 3000],
  ['8080', 8080],
  ['0', 0]
])('reads PORT=%j as %i', (value, port) => {
  expect(portFromEnv({ PORT: value })).toBe(port);
});

it.each(['http', '-1', '65536', '80.5'])('names PORT when it is %s', (value) => {
  expect(() => portFromEnv({ PORT: value })).toThrow(/^PORT must be/);
});
