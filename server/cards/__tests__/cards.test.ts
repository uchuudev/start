import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cardComponents } from '../../../src/cards/registry';
import { cardIds } from '../../../src/types/cards';
import { cardDefinitions, cards } from '..';
import { calendarCard } from '../calendar';
import { serverCard } from '../server';
import { timeCard } from '../time';
import { loadCard } from './load-card';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('card registries', () => {
  it('server and client registries list the same cards, in the same order, with the same titles', () => {
    expect(Object.keys(cardDefinitions)).toEqual([...cardIds]);
    expect(Object.keys(cardComponents)).toEqual([...cardIds]);
    for (const id of cardIds) {
      expect(cardComponents[id].title, id).toBe(cardDefinitions[id].title);
    }
  });

  it('every card has valid defaults that survive parse', () => {
    for (const id of cardIds) {
      const options = cardDefinitions[id].options as { defaults: (env: object) => unknown; parse: (raw: unknown, d: unknown) => unknown };
      const defaults = options.defaults({});
      expect(options.parse(JSON.parse(JSON.stringify(defaults)), defaults), id).toEqual(defaults);
    }
  });

  it('an empty env configures only the cards that need nothing', () => {
    expect(cards.list({}).filter((card) => card.configured).map((card) => card.id)).toEqual(['time', 'currency', 'server']);
  });
});

describe('time card', () => {
  it('defaults to UK and Japan and parses clocks defensively', () => {
    const defaults = timeCard.options.defaults({});
    expect(defaults.clocks.map((clock) => clock.timeZone)).toEqual(['Europe/London', 'Asia/Tokyo']);
    expect(
      timeCard.options.parse(
        { clocks: [{ label: ' NY ', timeZone: 'America/New_York' }, { label: 'Bad', timeZone: 'Mars/Olympus' }, { label: '', timeZone: 'UTC' }, 'x'] },
        defaults
      )
    ).toEqual({ clocks: [{ label: 'NY', timeZone: 'America/New_York' }] });
    expect(timeCard.options.parse({ clocks: [] }, defaults)).toEqual(defaults);
    expect(timeCard.options.parse('junk', defaults)).toEqual(defaults);
  });
});

describe('server card', () => {
  it('is never cached', () => {
    expect(serverCard.cache).toBe(false);
  });

  it('maps host metrics', async () => {
    const section = await loadCard('server', { env: { SYSTEM_TEMPERATURE_ROOT: '/nonexistent' } });
    expect(section.status).toBe('ready');
    expect(section.cpuCount).toBeGreaterThan(0);
    expect(section.memory.total).toBeGreaterThan(0);
    expect(section.loadAverage).toHaveLength(3);
    expect(section.temperatureCelsius).toBeUndefined();
  });

  it('falls back to the basic host facts on failure', () => {
    const fallback = serverCard.fallback({ status: 'error', message: 'System metrics are unavailable.' }, { env: {}, options: {}, timeZone: undefined });
    expect(fallback).toMatchObject({ status: 'error', message: 'System metrics are unavailable.' });
    expect(fallback.cpuCount).toBeGreaterThan(0);
  });
});

describe('calendar card', () => {
  const env = {
    FASTMAIL_CALDAV_USERNAME: 'user@example.com',
    FASTMAIL_CALDAV_PASSWORD: 'app-password-value',
    FASTMAIL_CALDAV_URL: 'https://caldav.example.com/dav/calendars/one/'
  };

  it('is configured only with a username, password and at least one URL', () => {
    expect(calendarCard.isConfigured(env)).toBe(true);
    expect(calendarCard.isConfigured({ ...env, FASTMAIL_CALDAV_URL: undefined, FASTMAIL_CALDAV_URLS: 'https://a.example.com/,https://b.example.com/' })).toBe(true);
    expect(calendarCard.isConfigured({ ...env, FASTMAIL_CALDAV_USERNAME: undefined, FASTMAIL_EMAIL: 'user@example.com' })).toBe(true);
    expect(calendarCard.isConfigured({ ...env, FASTMAIL_CALDAV_PASSWORD: '' })).toBe(false);
    expect(calendarCard.isConfigured({ ...env, FASTMAIL_CALDAV_URL: ' , ' })).toBe(false);
  });

  it('reads look-ahead and limit from env and validates option overrides', () => {
    const defaults = calendarCard.options.defaults({ FASTMAIL_CALENDAR_LOOKAHEAD_DAYS: '14', FASTMAIL_CALENDAR_LIMIT: '3' });
    expect(defaults).toEqual({ lookAheadDays: 14, limit: 3 });
    expect(calendarCard.options.parse({ lookAheadDays: 60, limit: 0 }, defaults)).toEqual({ lookAheadDays: 60, limit: 3 });
    expect(calendarCard.options.parse({ lookAheadDays: 1.5, limit: '9' }, defaults)).toEqual(defaults);
  });

  it.each([
    ['-1', { lookAheadDays: 1, limit: 1 }],
    ['0', { lookAheadDays: 1, limit: 1 }],
    ['5000', { lookAheadDays: 366, limit: 50 }]
  ])('keeps a look-ahead and limit of %s from env within what the settings form accepts', (value, expected) => {
    expect(calendarCard.options.defaults({ FASTMAIL_CALENDAR_LOOKAHEAD_DAYS: value, FASTMAIL_CALENDAR_LIMIT: value })).toEqual(expected);
  });

  it('maps a CalDAV REPORT into sorted, limited events without leaking the login', async () => {
    const soon = (days: number): string =>
      new Date(Date.now() + days * 86_400_000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const ics = (uid: string, title: string, days: number): string =>
      ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, `SUMMARY:${title}`, `DTSTART:${soon(days)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const fetchMock = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
      new Response(
        `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">${[ics('b', 'Later', 3), ics('a', 'Sooner', 1), ics('c', 'Last', 5)]
          .map((item) => `<d:response><d:propstat><d:prop><c:calendar-data>${item}</c:calendar-data></d:prop></d:propstat></d:response>`)
          .join('')}</d:multistatus>`,
        { status: 207 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const section = await loadCard('calendar', { env, timeZone: 'Europe/London', options: { limit: 2 } });
    expect(section.status).toBe('ready');
    expect(section.events.map((event) => event.title)).toEqual(['Sooner', 'Later']);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('REPORT');
    expect(JSON.stringify(section)).not.toMatch(/app-password-value|caldav\.example\.com|user@example\.com/);
  });

  it('explains a rejected login with a fixed message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 401 })));

    const section = await loadCard('calendar', { env });
    expect(section).toMatchObject({ status: 'error', events: [] });
    expect(section.message).toMatch(/rejected the login/);
    expect(JSON.stringify(section)).not.toContain('app-password-value');
  });
});

describe('an upstream that stalls after its headers', () => {
  const env = {
    COOLIFY_API_URL: 'https://coolify.example.com',
    COOLIFY_API_TOKEN: 'secret-token-value',
    WANIKANI_API_TOKEN: 'secret-token-value',
    FASTMAIL_CALDAV_USERNAME: 'user@example.com',
    FASTMAIL_CALDAV_PASSWORD: 'secret-token-value',
    FASTMAIL_CALDAV_URL: 'https://caldav.example.com/calendar/'
  };

  it.each(['coolify', 'wanikani', 'calendar', 'currency'] as const)('is cancelled with the %s card', async (id) => {
    const signals: AbortSignal[] = [];
    let reading = 0;
    vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init: RequestInit) => {
      const signal = init.signal as AbortSignal;
      signals.push(signal);
      // Like fetch: aborting the request also ends the body.
      const body = new ReadableStream({
        start: (controller) => signal.addEventListener('abort', () => controller.error(new Error('aborted'))),
        pull: () => {
          reading += 1;
          return new Promise<void>(() => undefined);
        }
      });
      return new Response(body, { status: 200 });
    }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const card = cardDefinitions[id] as unknown as { fetch: (context: object) => Promise<unknown>; options: { defaults: (env: object) => unknown } };
    const controller = new AbortController();
    const load = card.fetch({ env, options: card.options.defaults(env), timeZone: undefined, signal: controller.signal });
    const settled = expect(load).rejects.toThrow();
    await vi.waitFor(() => expect(reading).toBeGreaterThan(0));

    controller.abort();
    await settled;
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  }, 2_000);
});

describe('cancellation', () => {
  it('cards hand their abort signal to every upstream request', async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: unknown, init?: RequestInit) =>
          new Promise<Response>((_, reject) => {
            const signal = init?.signal;
            if (signal) {
              signals.push(signal);
              signal.addEventListener('abort', () => reject(new Error('aborted')));
            }
          })
      )
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const controller = new AbortController();
    const env = {
      COOLIFY_API_URL: 'https://coolify.example.com',
      COOLIFY_API_TOKEN: 'secret-token-value',
      WANIKANI_API_TOKEN: 'secret-token-value',
      FASTMAIL_CALDAV_USERNAME: 'user@example.com',
      FASTMAIL_CALDAV_PASSWORD: 'secret-token-value',
      FASTMAIL_CALDAV_URL: 'https://caldav.example.com/calendar/'
    };
    const loads = (['coolify', 'wanikani', 'calendar', 'currency'] as const).map((id) => {
      const card = cardDefinitions[id] as unknown as {
        fetch: (context: object) => Promise<unknown>;
        options: { defaults: (env: object) => unknown };
      };
      return card.fetch({ env, options: card.options.defaults(env), timeZone: undefined, signal: controller.signal });
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(signals.length).toBeGreaterThanOrEqual(loads.length);

    // Without the signal wired through, these would only settle after each service's own timeout.
    controller.abort();
    const results = await Promise.allSettled(loads);
    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(signals.every((each) => each.aborted)).toBe(true);
  }, 2_000);
});
