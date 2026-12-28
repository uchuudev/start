import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CardProps } from '@/cards/types';
import type { WanikaniSection } from '@/types/dashboard';
import { wanikaniCard } from '../../../server/cards/wanikani';

import { WanikaniPanel } from './wanikani-panel';

const render = (data: WanikaniSection | null): string => renderToStaticMarkup(createElement(WanikaniPanel, { data } as CardProps<'wanikani'>));
/** The large text under "Reviews" or "Lessons". */
const count = (html: string, label: 'Reviews' | 'Lessons' = 'Reviews'): string | undefined => new RegExp(`>${label}</p><p[^>]*text-5xl[^>]*>([^<]*)<`).exec(html)?.[1];

afterEach(() => vi.useRealTimers());

describe('WanikaniPanel', () => {
  it('says the number is unknown when WaniKani could not be asked, never 0', () => {
    const failed = wanikaniCard.fallback({ status: 'error', message: 'WaniKani summary is unavailable.' }, { env: {}, options: {}, timeZone: undefined });
    const html = render(failed);
    expect(count(html)).toBe('Unknown');
    expect(count(html, 'Lessons')).toBe('Unknown');
    expect(html).toContain('WaniKani summary is unavailable.');
  });

  it('shows the lessons next to the reviews, and only the missing one as unknown', () => {
    const both = render({ status: 'ready', reviewsAvailable: 42, lessonsAvailable: 5, upcomingReviews: [] });
    expect([count(both), count(both, 'Lessons')]).toEqual(['42', '5']);
    const reviewsOnly = render({ status: 'ready', reviewsAvailable: 42, upcomingReviews: [] });
    expect([count(reviewsOnly), count(reviewsOnly, 'Lessons')]).toEqual(['42', 'Unknown']);
  });

  it('shows a real 0, and a placeholder while loading', () => {
    const empty = render({ status: 'ready', reviewsAvailable: 0, lessonsAvailable: 0, upcomingReviews: [] });
    expect([count(empty), count(empty, 'Lessons')]).toEqual(['0', '0']);
    const loading = render(null);
    expect([count(loading), count(loading, 'Lessons')]).toEqual(['…', '…']);
  });

  it('counts reviews that became due since the answer was made', () => {
    vi.useFakeTimers({ now: new Date('2026-06-15T10:01:00Z'), toFake: ['Date'] });
    const html = render({
      status: 'ready',
      reviewsAvailable: 0,
      lessonsAvailable: 0,
      upcomingReviews: [
        { availableAt: '2026-06-15T10:00:00Z', count: 12 },
        { availableAt: '2026-06-15T11:00:00Z', count: 30 }
      ]
    });
    expect(count(html)).toBe('12');
    expect(html).not.toContain('minute ago');
  });
});
