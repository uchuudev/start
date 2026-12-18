import { describe, expect, it } from 'vitest';

import { dayPart, greetingFor, isDaytime } from './greeting';

describe('dayPart', () => {
  it('splits the day at 05:00, 12:00, 18:00 and 23:00', () => {
    expect([4, 5, 11, 12, 17, 18, 22, 23, 0].map(dayPart)).toEqual([
      'night',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
      'night',
      'night'
    ]);
  });
});

describe('greetingFor', () => {
  it('greets by the local hour', () => {
    expect(greetingFor(new Date(2026, 0, 5, 8, 30))).toEqual({ part: 'morning', text: 'Good morning', japanese: 'おはよう' });
    expect(greetingFor(new Date(2026, 0, 5, 19, 0)).text).toBe('Good evening');
  });
});

describe('isDaytime', () => {
  it('uses the hour in the given time zone', () => {
    const noonUtc = new Date('2026-01-05T12:00:00Z');
    expect(isDaytime(noonUtc, 'Europe/London')).toBe(true);
    expect(isDaytime(noonUtc, 'Asia/Tokyo')).toBe(false);
  });

  it('treats midnight as night', () => {
    expect(isDaytime(new Date('2026-01-05T00:00:00Z'), 'UTC')).toBe(false);
  });
});
