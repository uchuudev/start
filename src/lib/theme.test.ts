import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { loadTheme, resolveTheme } from './theme';

const html = readFileSync(path.resolve(import.meta.dirname, '../../index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

type Storage = Record<string, string> | 'blocked';

const storageOf = (stored: Storage) => ({
  getItem: (key: string): string | null => {
    if (stored === 'blocked') {
      throw new Error('blocked');
    }
    return stored[key] ?? null;
  },
  setItem: () => undefined
});

/** Runs the inline script of index.html and returns the theme it applied. */
const firstPaint = (stored: Storage, prefersDark: boolean): string => {
  const style = { colorScheme: '' };
  let dark: boolean | undefined;
  const document = { documentElement: { style, classList: { toggle: (_name: string, on: boolean) => (dark = on) } } };
  new Function('localStorage', 'matchMedia', 'document', script)(storageOf(stored), () => ({ matches: prefersDark }), document);
  expect(style.colorScheme).toBe(dark ? 'dark' : 'light');
  return style.colorScheme;
};

describe('the theme script in index.html', () => {
  it.each<[string, Storage]>([
    ['nothing saved', {}],
    ['dark', { 'start:theme': 'dark' }],
    ['light', { 'start:theme': 'light' }],
    ['system', { 'start:theme': 'system' }],
    ['a saved theme and older settings', { 'start:theme': 'light', 'start:settings': '{"theme":"dark","hiddenCards":[]}' }],
    ['system and older settings', { 'start:theme': 'system', 'start:settings': '{"theme":"dark","hiddenCards":[]}' }],
    ['only older settings', { 'start:settings': '{"theme":"dark","hiddenCards":[]}' }],
    ['an invalid theme', { 'start:theme': 'blue' }],
    ['broken older settings', { 'start:settings': '{' }],
    ['blocked storage', 'blocked']
  ])('applies the theme the page then uses: %s', (_, stored) => {
    for (const prefersDark of [true, false]) {
      vi.stubGlobal('window', { localStorage: storageOf(stored) });
      expect(firstPaint(stored, prefersDark)).toBe(resolveTheme(loadTheme(), prefersDark));
    }
  });
});
