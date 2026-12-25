import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CardProps } from '@/cards/types';
import type { WanikaniSection } from '@/types/dashboard';
import { wanikaniCard } from '../../../server/cards/wanikani';

import { WanikaniPanel } from './wanikani-panel';

const render = (data: WanikaniSection | null): string => renderToStaticMarkup(createElement(WanikaniPanel, { data } as CardProps<'wanikani'>));
/** The large text under "Reviews". */
const count = (html: string): string | undefined => /text-5xl[^>]*>([^<]*)</.exec(html)?.[1];

afterEach(() => vi.useRealTimers());

describe('WanikaniPanel', () => {
  it('says the number is unknown when WaniKani could not be asked, never 0', () => {
    const failed = wanikaniCard.fallback({ status: 'error', message: 'WaniKani summary is unavailable.' }, { env: {}, options: {}, timeZone: undefined });
    const html = render(failed);
    expect(count(html)).toBe('Unknown');
    expect(html).toContain('WaniKani summary is unavailable.');
  });

  it('shows a real 0, and a placeholder while loading', () => {
    expect(count(render({ status: 'ready', reviewsAvailable: 0, lessonsAvailable: 0, upcomingReviews: [] }))).toBe('0');
    expect(count(render(null))).toBe('…');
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
