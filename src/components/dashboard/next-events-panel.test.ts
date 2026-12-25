import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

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
});
