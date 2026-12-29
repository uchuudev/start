import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CardProps } from '@/cards/types';
import type { CalendarSection } from '@/types/dashboard';

import { NextEventsPanel } from './next-events-panel';

const render = (data: CalendarSection): string => renderToStaticMarkup(createElement(NextEventsPanel, { data } as CardProps<'calendar'>));
const message = 'Some events could not be read and may be missing from this list.';
const events: CalendarSection['events'] = [{ id: '1', title: 'Made-up event', startsAt: '2026-06-15T10:00:00Z', allDay: false }];

describe('NextEventsPanel', () => {
  it('says that something is missing next to the events it can show', () => {
    const html = render({ status: 'ready', message, events });
    expect(html).toContain(message);
    expect(html).toContain('Made-up event');
  });

  it('says so instead of "No upcoming events." when nothing could be read', () => {
    const html = render({ status: 'ready', message, events: [] });
    expect(html.split(message)).toHaveLength(2);
    expect(html).not.toContain('No upcoming events.');
  });

  describe.each(['Europe/London', 'Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Kiritimati'])('in %s', (timeZone) => {
    afterEach(() => vi.useRealTimers());

    const show = (event: CalendarSection['events'][number]): string => {
      vi.stubEnv('TZ', timeZone);
      // 18:00 on 28 January for the viewer.
      vi.useFakeTimers({ now: new Date(2027, 0, 28, 18), toFake: ['Date'] });
      expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
      return render({ status: 'ready', events: [event] });
    };
    // Midnight in London, which is another day or hour elsewhere: the panel must go by the days.
    const allDay = (firstDay: string, lastDay: string): string =>
      show({ id: '1', title: 'Made-up event', startsAt: `${firstDay}T00:00:00Z`, allDay: true, firstDay, lastDay });

    it('shows an all-day event as its date, without a time', () => {
      const html = allDay('2027-01-29', '2027-01-29');
      expect(html).toContain('>29 Jan 2027<');
      expect(html).toContain('>tomorrow<');
      expect(html).not.toMatch(/\d:\d\d|hour/);
      expect(allDay('2027-01-28', '2027-01-28')).toContain('>today<');
    });

    it('shows the first and last day of a longer all-day event', () => {
      expect(allDay('2027-01-29', '2027-01-31')).toMatch(/>29\s?–\s?31 Jan 2027</);
      expect(allDay('2027-01-29', '2027-02-02')).toMatch(/>29 Jan\s–\s2 Feb 2027</);
      expect(allDay('2026-12-30', '2027-01-02')).toMatch(/>30 Dec 2026\s–\s2 Jan 2027</);
    });

    it('still shows the time of a timed event', () => {
      vi.stubEnv('TZ', timeZone);
      const html = show({ id: '1', title: 'Made-up event', startsAt: new Date(2027, 0, 29, 0).toISOString(), allDay: false });
      expect(html).toContain('>29 Jan 2027, 00:00<');
      expect(html).toContain('>in 6 hours<');
    });
  });
});
