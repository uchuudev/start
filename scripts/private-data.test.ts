import { describe, expect, it } from 'vitest';

import { findPrivateData } from './private-data';

// Joined at run time, so this file passes the check it tests.
const join = (...parts: string[]): string => parts.join('');

describe('findPrivateData', () => {
  it.each([
    ['tailnet name', join('https://box.tail1234.ts', '.net/')],
    ['private address', join('http://192.', '168.1.20:3000')],
    ['private address', join('100.', '101.102.103')],
    ['local host name', join('http://nas', '.local/')],
    ['home directory', join('/ho', 'me/someone/project')],
    ['email address', join('someone', '@mail.test')]
  ])('finds a %s', (kind, text) => {
    expect(findPrivateData(text)).toEqual([kind]);
  });

  it.each(['you@example.com', 'react@19.3.1', '"@dnd-kit/sortable": "10.0.0"', 'http://127.0.0.1:3000', '/home/user/start', 'Co-Authored-By: A <noreply@example.org>'])(
    'allows %s',
    (text) => {
      expect(findPrivateData(text)).toEqual([]);
    }
  );
});
