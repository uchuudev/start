import { afterEach, describe, expect, it, vi } from 'vitest';

import { eventsFromIcs, normalizeTimeZone } from '../calendar-events';
import { calendarReportBody, loadCalendar, parseCalendarMultistatus } from '../fastmail';

const calendar = (...events: string[]): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//EN', ...events, 'END:VCALENDAR'].join('\r\n');

const vevent = (lines: string[]): string => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n');

const rangeStart = new Date('2026-03-01T00:00:00Z');
const rangeEnd = new Date('2026-04-30T00:00:00Z');

describe('normalizeTimeZone', () => {
  it('keeps valid IANA zones and falls back for junk', () => {
    expect(normalizeTimeZone('Asia/Tokyo')).toBe('Asia/Tokyo');
    expect(normalizeTimeZone('Not/AZone')).not.toBe('Not/AZone');
    expect(normalizeTimeZone(undefined)).toBeTruthy();
  });
});

describe('eventsFromIcs', () => {
  it('reads UTC events as-is', () => {
    const ics = calendar(
      vevent(['UID:utc-1', 'SUMMARY:Standup', 'LOCATION:Room 1', 'DTSTART:20260310T090000Z', 'DTEND:20260310T093000Z'])
    );

    expect(eventsFromIcs(ics, rangeStart, rangeEnd, 'Europe/London')).toEqual([
      {
        id: 'utc-1',
        title: 'Standup',
        location: 'Room 1',
        startsAt: '2026-03-10T09:00:00.000Z',
        endsAt: '2026-03-10T09:30:00.000Z',
        allDay: false
      }
    ]);
  });

  it('resolves TZID times with Intl, across a DST change', () => {
    const ics = calendar(
      vevent(['UID:tz-1', 'SUMMARY:Before BST', 'DTSTART;TZID=Europe/London:20260327T100000', 'DTEND;TZID=Europe/London:20260327T110000']),
      vevent(['UID:tz-2', 'SUMMARY:After BST', 'DTSTART;TZID=Europe/London:20260330T100000', 'DTEND;TZID=Europe/London:20260330T110000']),
      vevent(['UID:tz-3', 'SUMMARY:Tokyo', 'DTSTART;TZID=Asia/Tokyo:20260330T100000', 'DTEND;TZID=Asia/Tokyo:20260330T110000'])
    );

    const events = eventsFromIcs(ics, rangeStart, rangeEnd, 'UTC');
    expect(events.map((event) => [event.title, event.startsAt])).toEqual([
      ['Before BST', '2026-03-27T10:00:00.000Z'],
      ['After BST', '2026-03-30T09:00:00.000Z'],
      ['Tokyo', '2026-03-30T01:00:00.000Z']
    ]);
  });

  it('places floating and all-day events in the requested (client) time zone', () => {
    const ics = calendar(
      vevent(['UID:float-1', 'SUMMARY:Floating', 'DTSTART:20260310T090000', 'DTEND:20260310T100000']),
      vevent(['UID:day-1', 'SUMMARY:Holiday', 'DTSTART;VALUE=DATE:20260312', 'DTEND;VALUE=DATE:20260313'])
    );

    const tokyo = eventsFromIcs(ics, rangeStart, rangeEnd, 'Asia/Tokyo');
    expect(tokyo.find((event) => event.id === 'float-1')?.startsAt).toBe('2026-03-10T00:00:00.000Z');
    expect(tokyo.find((event) => event.id === 'day-1')).toMatchObject({
      allDay: true,
      startsAt: '2026-03-11T15:00:00.000Z',
      endsAt: '2026-03-12T15:00:00.000Z'
    });

    const london = eventsFromIcs(ics, rangeStart, rangeEnd, 'Europe/London');
    expect(london.find((event) => event.id === 'float-1')?.startsAt).toBe('2026-03-10T09:00:00.000Z');
  });

  it('expands recurring events inside the range only', () => {
    const ics = calendar(
      vevent([
        'UID:weekly',
        'SUMMARY:Weekly',
        'DTSTART;TZID=Europe/London:20260216T180000',
        'DTEND;TZID=Europe/London:20260216T190000',
        'RRULE:FREQ=WEEKLY;COUNT=10'
      ])
    );

    const events = eventsFromIcs(ics, rangeStart, new Date('2026-04-01T00:00:00Z'), 'UTC');
    expect(events.map((event) => event.startsAt)).toEqual([
      '2026-03-02T18:00:00.000Z',
      '2026-03-09T18:00:00.000Z',
      '2026-03-16T18:00:00.000Z',
      '2026-03-23T18:00:00.000Z',
      // British Summer Time starts on 29 March 2026.
      '2026-03-30T17:00:00.000Z'
    ]);
    expect(events[0]?.endsAt).toBe('2026-03-02T19:00:00.000Z');
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
  });

  it('drops events outside the range and names untitled ones', () => {
    const ics = calendar(
      vevent(['UID:old', 'SUMMARY:Old', 'DTSTART:20260101T090000Z', 'DTEND:20260101T100000Z']),
      vevent(['UID:late', 'SUMMARY:Late', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z']),
      vevent(['UID:blank', 'DTSTART:20260315T090000Z', 'DTEND:20260315T100000Z'])
    );

    expect(eventsFromIcs(ics, rangeStart, rangeEnd, 'UTC')).toEqual([
      expect.objectContaining({ id: 'blank', title: '(untitled)', location: undefined })
    ]);
  });
});

describe('parseCalendarMultistatus', () => {
  const escape = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const response = (...ics: string[]): string => `<?xml version="1.0" encoding="utf-8"?>
<d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
${ics
  .map(
    (body, index) => `  <d:response>
    <d:href>/calendar/event-${index}.ics</d:href>
    <d:propstat>
      <d:prop>
        <d:getetag>"etag-${index}"</d:getetag>
        <cal:calendar-data>${escape(body)}</cal:calendar-data>
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>`
  )
  .join('\n')}
</d:multistatus>`;

  it('reads calendar-data from every response, whatever the namespace prefix', () => {
    const xml = response(
      calendar(vevent(['UID:a', 'SUMMARY:A & B', 'DTSTART:20260310T090000Z', 'DTEND:20260310T100000Z'])),
      calendar(vevent(['UID:b', 'SUMMARY:Second', 'DTSTART:20260311T090000Z', 'DTEND:20260311T100000Z']))
    );

    expect(parseCalendarMultistatus(xml, rangeStart, rangeEnd, 'UTC').events.map((event) => event.title)).toEqual(['A & B', 'Second']);
  });

  it('skips calendar objects that fail to parse, and counts them', () => {
    const xml = response(
      'not an ics file',
      calendar(vevent(['UID:ok', 'SUMMARY:Fine', 'DTSTART:20260310T090000Z', 'DTEND:20260310T100000Z']))
    );

    const { events, unreadable } = parseCalendarMultistatus(xml, rangeStart, rangeEnd, 'UTC');
    expect(events.map((event) => event.id)).toEqual(['ok']);
    expect(unreadable).toBe(1);
  });

  it('returns nothing for an empty multistatus', () => {
    expect(parseCalendarMultistatus(response(), rangeStart, rangeEnd, 'UTC')).toEqual({ events: [], unreadable: 0 });
  });

  const fine = calendar(vevent(['UID:ok', 'SUMMARY:Fine', 'DTSTART:20260310T090000Z', 'DTEND:20260310T100000Z']));
  const read = (xml: string) => parseCalendarMultistatus(xml, rangeStart, rangeEnd, 'UTC');

  it.each([
    ['a namespace declaration', '<cal:calendar-data xmlns:cal="urn:ietf:params:xml:ns:caldav">'],
    ['a content type and version', '<cal:calendar-data content-type="text/calendar" version="2.0">']
  ])('reads calendar-data with %s', (_label, tag) => {
    const xml = response(fine);
    for (const text of [xml, xml.replace(/BEGIN:VCALENDAR[^<]*/, (ics) => `<![CDATA[${ics}]]>`)]) {
      const { events, unreadable } = read(text.replace('<cal:calendar-data>', tag));
      expect(events.map((event) => event.title)).toEqual(['Fine']);
      expect(unreadable).toBe(0);
    }
  });

  it.each(['&#13;\n', '&#xD;\n', '&#xd;&#xa;', '&#13;&#10;'])('reads calendar-data with line ends escaped as %j', (lineEnd) => {
    const { events, unreadable } = read(response(fine).replaceAll('\r\n', lineEnd));
    expect(events.map((event) => event.title)).toEqual(['Fine']);
    expect(unreadable).toBe(0);
  });

  it('decodes text once only', () => {
    const ics = calendar(vevent(['UID:a', 'SUMMARY:Type &#13; or &lt;', 'DTSTART:20260310T090000Z']));
    expect(read(response(ics)).events[0]?.title).toBe('Type &#13; or &lt;');
  });

  it('keeps the other events of an object when one is unreadable', () => {
    const ics = calendar(
      vevent(['UID:bad', 'SUMMARY:Bad', 'DTSTART:nonsense']),
      vevent(['UID:none', 'SUMMARY:No start']),
      vevent(['UID:ok', 'SUMMARY:Fine', 'DTSTART:20260310T090000Z'])
    );
    const { events, unreadable } = read(response(ics));
    expect(events.map((event) => event.id)).toEqual(['ok']);
    expect(unreadable).toBe(2);
  });

  it('keeps a series when one changed occurrence is unreadable, without its old time', () => {
    const ics = calendar(
      vevent(['UID:s', 'SUMMARY:Daily', 'DTSTART:20260310T090000Z', 'RRULE:FREQ=DAILY;COUNT=3']),
      vevent(['UID:s', 'SUMMARY:Moved', 'RECURRENCE-ID:20260311T090000Z', 'DTSTART:nonsense'])
    );
    const { events, unreadable } = read(response(ics));
    expect(events.map((event) => event.startsAt)).toEqual(['2026-03-10T09:00:00.000Z', '2026-03-12T09:00:00.000Z']);
    expect(unreadable).toBe(1);
  });

  it('counts events the server sent without data, but not the calendar itself', () => {
    const empty = (href: string): string => `<d:response><d:href>${href}</d:href><d:propstat><d:prop><d:getetag/></d:prop></d:propstat></d:response>`;
    const wrap = (...items: string[]): string => `<d:multistatus xmlns:d="DAV:">${items.join('')}</d:multistatus>`;
    expect(read(wrap(empty('/calendar/'))).unreadable).toBe(0);
    expect(read(wrap(empty('/calendar/'), empty('/calendar/a.ics'))).unreadable).toBe(1);
  });

  it('does not count objects that hold something other than events', () => {
    expect(read(response(calendar('BEGIN:VTODO', 'UID:t', 'END:VTODO')))).toEqual({ events: [], unreadable: 0 });
  });

  it('counts a series with too many repeats to work through', () => {
    const ics = calendar(vevent(['UID:h', 'SUMMARY:Hourly', 'DTSTART:20000101T000000Z', 'RRULE:FREQ=HOURLY;COUNT=900000']));
    expect(read(response(ics)).unreadable).toBe(1);
  });

  it('refuses an answer that was cut off', () => {
    const xml = response(fine, fine);
    expect(() => read(xml.slice(0, xml.indexOf('</d:response>') + '</d:response>'.length))).toThrow(/unexpected answer/);
    expect(() => read('<d:multistatus xmlns:d="DAV:">')).toThrow(/unexpected answer/);
  });

  it('accepts an empty self-closing multistatus', () => {
    expect(read('<d:multistatus xmlns:d="DAV:"/>')).toEqual({ events: [], unreadable: 0 });
  });

  it('refuses an answer that is not a multistatus', () => {
    expect(() => read('<html><body>Sign in</body></html>')).toThrow(/unexpected answer/);
  });
});

describe('calendarReportBody', () => {
  it('asks for VEVENTs in the UTC time range', () => {
    const body = calendarReportBody(new Date('2026-03-01T12:34:56.789Z'), new Date('2026-04-01T00:00:00Z'));
    expect(body).toContain('<c:time-range start="20260301T123456Z" end="20260401T000000Z" />');
    expect(body).toContain('<c:comp-filter name="VEVENT">');
  });
});

describe('loadCalendar', () => {
  afterEach(() => vi.useRealTimers());

  it('asks for a day more on either side, so servers that treat all-day events as UTC still send today', async () => {
    // 20:00 on 15 March in New York, when 15 March is already over in UTC.
    vi.useFakeTimers({ now: new Date('2026-03-16T00:00:00Z'), toFake: ['Date'] });
    const birthday = calendar(
      vevent(['UID:birthday', 'SUMMARY:Birthday', 'DTSTART;VALUE=DATE:19900315', 'RRULE:FREQ=YEARLY']),
      vevent(['UID:over', 'SUMMARY:Over', 'DTSTART:20260315T100000Z', 'DTEND:20260315T110000Z'])
    );
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      new Response(`<multistatus><response><calendar-data>${birthday}</calendar-data></response></multistatus>`, { status: 207 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const section = await loadCalendar(
      { username: 'user', password: 'password', urls: ['https://caldav.example.com/calendar/'] },
      { lookAheadDays: 7, limit: 6 },
      'America/New_York'
    );

    expect(fetchMock.mock.calls[0]?.[1].body).toContain('<c:time-range start="20260315T000000Z" end="20260324T000000Z" />');
    expect(section.events.map((event) => [event.title, event.startsAt])).toEqual([['Birthday', '2026-03-15T04:00:00.000Z']]);
  });

  it('says that something is missing when an event cannot be read', async () => {
    vi.useFakeTimers({ now: new Date('2026-03-16T00:00:00Z'), toFake: ['Date'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const item = (ics: string): string => `<response><propstat><prop><calendar-data>${ics}</calendar-data></prop></propstat></response>`;
    const fine = item(calendar(vevent(['UID:ok', 'SUMMARY:Fine', 'DTSTART:20260317T100000Z'])));
    const load = (body: string) => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(`<multistatus>${body}</multistatus>`, { status: 207 })));
      return loadCalendar({ username: 'user', password: 'password', urls: ['https://caldav.example.com/calendar/'] }, { lookAheadDays: 7, limit: 6 }, 'UTC');
    };

    const partial = await load(fine + item('Secret text'));
    expect(partial).toMatchObject({ status: 'ready', message: 'Some events could not be read and may be missing from this list.' });
    expect(partial.events.map((event) => event.title)).toEqual(['Fine']);
    expect(String(warn.mock.calls)).not.toContain('Secret');

    expect(await load(item('Secret text'))).toMatchObject({ events: [], message: expect.stringContaining('may be missing') });
    expect((await load(fine)).message).toBeUndefined();
  });
});
