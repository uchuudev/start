import { describe, expect, it, vi } from 'vitest';

import { getDashboardSection, sectionTimeout } from './api';

describe('sectionTimeout', () => {
  it('returns the section when it resolves in time', async () => {
    await expect(sectionTimeout('ok', async () => 'value', () => 'fallback', 50)).resolves.toBe('value');
  });

  it('returns the fallback when the section is too slow', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fallback = vi.fn((reason: 'timeout' | 'error') => `fallback:${reason}`);

    await expect(sectionTimeout('slow', () => new Promise<string>(() => undefined), fallback, 10)).resolves.toBe('fallback:timeout');
  });

  it('returns the fallback when the section throws, synchronously or not', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(sectionTimeout('async', async () => Promise.reject(new Error('x')), (reason) => reason, 50)).resolves.toBe('error');
    await expect(
      sectionTimeout(
        'sync',
        () => {
          throw new Error('x');
        },
        (reason) => reason,
        50
      )
    ).resolves.toBe('error');
  });
});

describe('getDashboardSection', () => {
  it('rejects unknown and prototype section names', async () => {
    await expect(getDashboardSection('nope')).resolves.toBeUndefined();
    await expect(getDashboardSection('constructor')).resolves.toBeUndefined();
    await expect(getDashboardSection('__proto__')).resolves.toBeUndefined();
  });

  it('serves a missing-config section without credentials', async () => {
    vi.stubEnv('WANIKANI_API_TOKEN', '');
    await expect(getDashboardSection('wanikani')).resolves.toMatchObject({ status: 'missing-config' });
  });
});
