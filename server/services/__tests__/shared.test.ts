import { describe, expect, it } from 'vitest';

import { canonicalTimeZone, TimeoutError, withTimeout } from '../shared';

describe('canonicalTimeZone', () => {
  it('returns the canonical IANA name', () => {
    expect(canonicalTimeZone('Europe/London')).toBe('Europe/London');
    expect(canonicalTimeZone('europe/london')).toBe('Europe/London');
    expect(canonicalTimeZone(' Asia/Tokyo ')).toBe('Asia/Tokyo');
    expect(canonicalTimeZone('UTC')).toBe('UTC');
  });

  it('rejects missing, invalid and oversized values', () => {
    expect(canonicalTimeZone(undefined)).toBeUndefined();
    expect(canonicalTimeZone('')).toBeUndefined();
    expect(canonicalTimeZone('Not/AZone')).toBeUndefined();
    expect(canonicalTimeZone('Europe/London'.repeat(10))).toBeUndefined();
  });
});

describe('withTimeout', () => {
  it('aborts the inner signal when the parent signal aborts', async () => {
    const parent = new AbortController();
    let inner: AbortSignal | undefined;
    const pending = withTimeout(
      (signal) =>
        new Promise((_, reject) => {
          inner = signal;
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      10_000,
      parent.signal
    );

    parent.abort();
    await expect(pending).rejects.toThrow('aborted');
    expect(inner?.aborted).toBe(true);
  });

  it('reports the timeout, not the error the aborted request gives', async () => {
    const stalled = withTimeout((signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))), 5);
    await expect(stalled).rejects.toBeInstanceOf(TimeoutError);
  });

  it('rejects at once when the parent is already aborted', async () => {
    const parent = new AbortController();
    parent.abort();
    let inner: AbortSignal | undefined;
    await expect(
      withTimeout(
        async (signal) => {
          inner = signal;
          return new Promise(() => undefined);
        },
        10_000,
        parent.signal
      )
    ).rejects.toBeInstanceOf(TimeoutError);
    expect(inner?.aborted).toBe(true);
  });
});
