import { describe, expect, it } from 'vitest';

import { eventsFromIcs } from '../calendar-events';

const calendar = (...components: string[][]): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Example//Made-up calendar//EN', ...components.flat(), 'END:VCALENDAR'].join('\r\n');

const vevent = (...lines: string[]): string[] => ['BEGIN:VEVENT', 'DTSTAMP:20200101T000000Z', ...lines, 'END:VEVENT'];

type Options = { from: string; to: string; timeZone?: string };

const read = (ics: string, { from, to, timeZone = 'Europe/London' }: Options) =>
  eventsFromIcs(ics, new Date(from), new Date(to), timeZone).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

const starts = (ics: string, options: Options): string[] => read(ics, options).map((event) => event.startsAt);

describe('long-running repeats', () => {
  const range = { from: '2026-03-10T00:00:00Z', to: '2026-03-12T00:00:00Z' };

  it('still shows a daily event years after it started', () => {
    const ics = calendar(
      vevent('UID:daily', 'SUMMARY:Stretching', 'DTSTART;TZID=Europe/London:20190107T073000', 'DURATION:PT15M', 'RRULE:FREQ=DAILY')
    );
    expect(read(ics, range).map(({ startsAt, endsAt }) => [startsAt, endsAt])).toEqual([
      ['2026-03-10T07:30:00.000Z', '2026-03-10T07:45:00.000Z'],
      ['2026-03-11T07:30:00.000Z', '2026-03-11T07:45:00.000Z']
    ]);
  });

  it('keeps the rhythm of a fortnightly event that is a decade old', () => {
    const ics = calendar(
      vevent('UID:bins', 'SUMMARY:Recycling', 'DTSTART;TZID=Europe/London:20160105T070000', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH')
    );
    // 5 January 2016 plus 266 fortnights is 17 March 2026.
    expect(starts(ics, { from: '2026-03-09T00:00:00Z', to: '2026-03-30T00:00:00Z' })).toEqual([
      '2026-03-17T07:00:00.000Z',
      '2026-03-19T07:00:00.000Z'
    ]);
  });

  it('counts COUNT from the start of the series', () => {
    const series = (count: number): string =>
      calendar(vevent('UID:course', 'SUMMARY:Course', 'DTSTART:20250101T090000Z', 'DTEND:20250101T100000Z', `RRULE:FREQ=DAILY;COUNT=${count}`));
    // 10 March 2026 is day 434.
    expect(starts(series(434), range)).toEqual(['2026-03-10T09:00:00.000Z']);
    expect(starts(series(433), range)).toEqual([]);
  });

  it.each([
    // Neither rule matches its own start, a Wednesday in March.
    ['FREQ=WEEKLY;BYDAY=TH;COUNT=3', ['2026-03-04', '2026-03-05', '2026-03-12']],
    ['FREQ=YEARLY;BYMONTH=4;COUNT=2', ['2026-03-04', '2026-04-04']]
  ])('counts the start of the series in %s', (rule, days) => {
    const ics = calendar(vevent('UID:count', 'DTSTART:20260304T090000Z', `RRULE:${rule}`));
    expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2028-01-01T00:00:00Z' })).toEqual(days.map((day) => `${day}T09:00:00.000Z`));
  });

  it('handles an hourly event that has run for many years', () => {
    const ics = calendar(vevent('UID:hourly', 'SUMMARY:Water', 'DTSTART:20050101T001500Z', 'RRULE:FREQ=HOURLY;INTERVAL=6'));
    expect(starts(ics, { from: '2026-03-10T00:00:00Z', to: '2026-03-10T13:00:00Z' })).toEqual([
      '2026-03-10T00:15:00.000Z',
      '2026-03-10T06:15:00.000Z',
      '2026-03-10T12:15:00.000Z'
    ]);
  });
});

it('respects INTERVAL in an hourly rule that is limited to some hours', () => {
  const ics = calendar(vevent('UID:hours', 'DTSTART:20260301T090000Z', 'RRULE:FREQ=HOURLY;INTERVAL=5;BYHOUR=9,17'));
  expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2026-03-07T00:00:00Z' })).toEqual([
    '2026-03-01T09:00:00.000Z',
    '2026-03-04T17:00:00.000Z',
    '2026-03-06T09:00:00.000Z'
  ]);
});

it.each(['FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30', 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30', 'FREQ=DAILY;INTERVAL=7;BYDAY=TU', 'FREQ=DAILY;INTERVAL=999999999'])(
  'does not hang on %s, which never matches again',
  (rule) => {
    // 2 March 2026 is a Monday.
    const ics = calendar(vevent('UID:never', 'DTSTART:20260302T090000Z', `RRULE:${rule}`));
    expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2027-04-01T00:00:00Z' })).toEqual(['2026-03-02T09:00:00.000Z']);
  }
);

describe('changed and cancelled occurrences', () => {
  const weekly = [
    'UID:choir',
    'SUMMARY:Choir',
    'LOCATION:Example Hall',
    'DTSTART;TZID=Europe/London:20260106T190000',
    'DTEND;TZID=Europe/London:20260106T203000',
    'RRULE:FREQ=WEEKLY'
  ];
  const range = { from: '2026-03-09T00:00:00Z', to: '2026-03-26T00:00:00Z' };

  it('shows a moved occurrence only at its new time, with its new details', () => {
    const ics = calendar(
      vevent(...weekly),
      vevent(
        'UID:choir',
        'SUMMARY:Choir (moved)',
        'LOCATION:Example Church',
        'RECURRENCE-ID;TZID=Europe/London:20260317T190000',
        'DTSTART;TZID=Europe/London:20260318T180000',
        'DTEND;TZID=Europe/London:20260318T190000'
      )
    );
    const events = read(ics, range);
    expect(events.map(({ title, location, startsAt, endsAt }) => [title, location, startsAt, endsAt])).toEqual([
      ['Choir', 'Example Hall', '2026-03-10T19:00:00.000Z', '2026-03-10T20:30:00.000Z'],
      ['Choir (moved)', 'Example Church', '2026-03-18T18:00:00.000Z', '2026-03-18T19:00:00.000Z'],
      ['Choir', 'Example Hall', '2026-03-24T19:00:00.000Z', '2026-03-24T20:30:00.000Z']
    ]);
    expect(new Set(events.map((event) => event.id)).size).toBe(3);
  });

  it.each([
    ['UTC', 'RECURRENCE-ID:20260331T180000Z'],
    ['another zone', 'RECURRENCE-ID;TZID=Asia/Tokyo:20260401T030000'],
    ['a plain date', 'RECURRENCE-ID;VALUE=DATE:20260331'],
    ['no zone', 'RECURRENCE-ID:20260331T190000']
  ])('recognises the old time written in %s', (_, recurrenceId) => {
    const ics = calendar(
      vevent(...weekly),
      vevent('UID:choir', 'SUMMARY:Choir', recurrenceId, 'DTSTART;TZID=Europe/London:20260402T190000', 'DURATION:PT1H')
    );
    // After British Summer Time starts, 19:00 is 18:00 UTC.
    expect(starts(ics, { from: '2026-03-30T00:00:00Z', to: '2026-04-06T00:00:00Z' })).toEqual(['2026-04-02T18:00:00.000Z']);
  });

  it('finds an occurrence that moved into the range from far away, and drops one that moved out', () => {
    const move = (from: string, to: string): string[] =>
      vevent('UID:choir', 'SUMMARY:Choir', `RECURRENCE-ID;TZID=Europe/London:${from}`, `DTSTART;TZID=Europe/London:${to}`, 'DURATION:PT1H');
    const ics = calendar(vevent(...weekly), move('20260901T190000', '20260311T120000'), move('20260310T190000', '20260701T190000'));
    expect(starts(ics, { from: '2026-03-09T00:00:00Z', to: '2026-03-16T00:00:00Z' })).toEqual(['2026-03-11T12:00:00.000Z']);
  });

  it('uses the newest version when an occurrence changed twice', () => {
    const change = (sequence: number, time: string): string[] =>
      vevent('UID:choir', `SEQUENCE:${sequence}`, 'RECURRENCE-ID:20260310T190000Z', `DTSTART:20260311T${time}Z`, 'DURATION:PT1H');
    const ics = calendar(vevent(...weekly), change(2, '110000'), change(1, '100000'));
    expect(starts(ics, { from: '2026-03-09T00:00:00Z', to: '2026-03-16T00:00:00Z' })).toEqual(['2026-03-11T11:00:00.000Z']);
  });

  it.each([
    ['STATUS:CANCELLED', vevent('UID:choir', 'STATUS:CANCELLED', 'RECURRENCE-ID:20260317T190000Z', 'DTSTART:20260317T190000Z'), []],
    ['EXDATE', [], ['EXDATE;TZID=Europe/London:20260317T190000']],
    ['EXDATE in UTC', [], ['EXDATE:20260317T190000Z']],
    ['EXDATE as a date', [], ['EXDATE;VALUE=DATE:20260317']],
    ['EXDATE in a list', [], ['EXDATE;TZID=Europe/London:20260203T190000,20260317T190000']]
  ])('hides an occurrence cancelled with %s', (_, extraEvent, extraLines) => {
    const ics = calendar(vevent(...weekly, ...extraLines), extraEvent);
    expect(starts(ics, range)).toEqual(['2026-03-10T19:00:00.000Z', '2026-03-24T19:00:00.000Z']);
  });

  it('hides an event or a series that is cancelled as a whole', () => {
    const ics = calendar(
      vevent(...weekly, 'STATUS:CANCELLED'),
      vevent('UID:once', 'STATUS:CANCELLED', 'DTSTART:20260311T090000Z', 'DTEND:20260311T100000Z')
    );
    expect(starts(ics, range)).toEqual([]);
  });

  it('applies a change to all later occurrences', () => {
    const ics = calendar(
      vevent(...weekly),
      vevent(
        'UID:choir',
        'SUMMARY:Choir, later',
        'RECURRENCE-ID;RANGE=THISANDFUTURE;TZID=Europe/London:20260317T190000',
        'DTSTART;TZID=Europe/London:20260318T200000',
        'DURATION:PT1H'
      )
    );
    expect(starts(ics, { from: '2026-03-09T00:00:00Z', to: '2026-04-02T00:00:00Z' })).toEqual([
      '2026-03-10T19:00:00.000Z',
      '2026-03-18T20:00:00.000Z',
      '2026-03-25T20:00:00.000Z',
      '2026-04-01T19:00:00.000Z'
    ]);
  });

  it('shows a single occurrence whose series is not in the calendar', () => {
    const ics = calendar(vevent('UID:guest', 'RECURRENCE-ID:20260310T100000Z', 'DTSTART:20260311T100000Z', 'DTEND:20260311T110000Z'));
    expect(starts(ics, range)).toEqual(['2026-03-11T10:00:00.000Z']);
  });
});

describe('repeating all-day events', () => {
  const birthday = calendar(vevent('UID:birthday', 'SUMMARY:Birthday', 'DTSTART;VALUE=DATE:16040315', 'RRULE:FREQ=YEARLY'));

  it.each([
    ['Europe/London', '2026-03-15T00:00:00.000Z', '2026-03-16T00:00:00.000Z'],
    ['Asia/Tokyo', '2026-03-14T15:00:00.000Z', '2026-03-15T15:00:00.000Z'],
    ['America/Los_Angeles', '2026-03-15T07:00:00.000Z', '2026-03-16T07:00:00.000Z']
  ])("shows today's birthday until midnight in %s", (timeZone, startsAt, endsAt) => {
    const at = (time: string, offset: number) => {
      const from = new Date(new Date(time).getTime() + offset);
      return eventsFromIcs(birthday, from, new Date(from.getTime() + 7 * 86_400_000), timeZone);
    };
    const expected = [expect.objectContaining({ title: 'Birthday', allDay: true, startsAt, endsAt })];
    expect(at(startsAt, 0)).toEqual(expected);
    expect(at(endsAt, -60_000)).toEqual(expected);
    expect(at(endsAt, 0)).toEqual([]);
  });

  it('shows a 29 February birthday in leap years only', () => {
    const ics = calendar(vevent('UID:leap', 'DTSTART;VALUE=DATE:20000229', 'RRULE:FREQ=YEARLY'));
    expect(starts(ics, { from: '2026-02-01T00:00:00Z', to: '2026-04-01T00:00:00Z' })).toEqual([]);
    expect(starts(ics, { from: '2028-02-01T00:00:00Z', to: '2028-04-01T00:00:00Z' })).toEqual(['2028-02-29T00:00:00.000Z']);
  });

  it('shows the current stretch of a repeating event that lasts several days', () => {
    const ics = calendar(
      vevent('UID:trip', 'SUMMARY:Trip', 'DTSTART;VALUE=DATE:20250327', 'DTEND;VALUE=DATE:20250401', 'RRULE:FREQ=YEARLY')
    );
    // The clocks change on 29 March, so the last midnight is an hour earlier in UTC.
    expect(read(ics, { from: '2026-03-30T12:00:00Z', to: '2026-04-30T00:00:00Z' })).toEqual([
      expect.objectContaining({ startsAt: '2026-03-27T00:00:00.000Z', endsAt: '2026-03-31T23:00:00.000Z' })
    ]);
  });

  it.each(['Europe/London', 'Asia/Tokyo', 'America/Los_Angeles', 'America/Santiago'])('gives the days themselves, whatever the time zone (%s)', (timeZone) => {
    const days = (...lines: string[]) =>
      read(calendar(vevent('UID:days', ...lines)), { from: '2026-03-20T00:00:00Z', to: '2026-04-20T00:00:00Z', timeZone }).map(
        (event) => event.allDay && [event.firstDay, event.lastDay]
      );
    expect(days('DTSTART;VALUE=DATE:20260329')).toEqual([['2026-03-29', '2026-03-29']]);
    expect(days('DTSTART;VALUE=DATE:20260329', 'DTEND;VALUE=DATE:20260330')).toEqual([['2026-03-29', '2026-03-29']]);
    // DTEND is the day after the last one. The clocks change on 29 March in London and 5 April in Santiago.
    expect(days('DTSTART;VALUE=DATE:20260328', 'DTEND;VALUE=DATE:20260407')).toEqual([['2026-03-28', '2026-04-06']]);
    expect(days('DTSTART;VALUE=DATE:20260328', 'DURATION:P2D', 'RRULE:FREQ=WEEKLY;COUNT=2')).toEqual([
      ['2026-03-28', '2026-03-29'],
      ['2026-04-04', '2026-04-05']
    ]);
    expect(days('DTSTART:20260329T000000', 'DTEND:20260330T000000')).toEqual([false]);
  });

  it('keeps the day when a timed series becomes all-day in another time zone', () => {
    const ics = calendar(
      vevent('UID:fair', 'DTSTART;TZID=America/New_York:20260301T090000', 'RRULE:FREQ=WEEKLY'),
      vevent('UID:fair', 'RECURRENCE-ID;RANGE=THISANDFUTURE;TZID=America/New_York:20260301T090000', 'DTSTART;VALUE=DATE:20260301')
    );
    // New York changes its clocks on 8 March, three weeks before London.
    expect(read(ics, { from: '2026-03-07T00:00:00Z', to: '2026-03-17T00:00:00Z' }).map((event) => event.allDay && event.firstDay)).toEqual([
      '2026-03-08',
      '2026-03-15'
    ]);
  });

  it('keeps an all-day event on its own day when the clocks skip midnight', () => {
    // In Santiago, 6 September 2026 starts at 01:00.
    const ics = calendar(vevent('UID:daily', 'DTSTART;VALUE=DATE:20260901', 'RRULE:FREQ=DAILY'));
    expect(starts(ics, { from: '2026-09-05T12:00:00Z', to: '2026-09-07T12:00:00Z', timeZone: 'America/Santiago' })).toEqual([
      '2026-09-05T04:00:00.000Z',
      '2026-09-06T04:00:00.000Z',
      '2026-09-07T03:00:00.000Z'
    ]);
  });

  it('understands all-day exceptions and ends written as local midnight in UTC', () => {
    const ics = calendar(
      vevent('UID:utc', 'DTSTART;VALUE=DATE:20260301', 'RRULE:FREQ=DAILY;UNTIL=20260304T230000Z', 'EXDATE:20260302T230000Z'),
      vevent('UID:utc', 'RECURRENCE-ID:20260303T230000Z', 'DTSTART;VALUE=DATE:20260310')
    );
    // Midnight in Berlin is 23:00 UTC the day before: 3 March is cancelled, 4 March moved and 5 March the last.
    expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2026-04-01T00:00:00Z', timeZone: 'Europe/Berlin' })).toEqual([
      '2026-02-28T23:00:00.000Z',
      '2026-03-01T23:00:00.000Z',
      '2026-03-04T23:00:00.000Z',
      '2026-03-09T23:00:00.000Z'
    ]);
  });

  it('moves and cancels all-day occurrences', () => {
    const ics = calendar(
      vevent('UID:clean', 'DTSTART;VALUE=DATE:20260302', 'RRULE:FREQ=WEEKLY', 'EXDATE;VALUE=DATE:20260309'),
      vevent('UID:clean', 'RECURRENCE-ID;VALUE=DATE:20260316', 'DTSTART;VALUE=DATE:20260318')
    );
    expect(starts(ics, { from: '2026-03-03T00:00:00Z', to: '2026-03-24T00:00:00Z', timeZone: 'Asia/Tokyo' })).toEqual([
      '2026-03-17T15:00:00.000Z',
      '2026-03-22T15:00:00.000Z'
    ]);
  });
});

describe('time zones and clock changes', () => {
  it('keeps the local time of a series through both clock changes', () => {
    const ics = calendar(
      vevent('UID:ny', 'DTSTART;TZID=America/New_York:20200106T090000', 'DTEND;TZID=America/New_York:20200106T100000', 'RRULE:FREQ=WEEKLY')
    );
    expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2026-03-10T00:00:00Z', timeZone: 'Asia/Tokyo' })).toEqual([
      '2026-03-02T14:00:00.000Z',
      '2026-03-09T13:00:00.000Z'
    ]);
    expect(starts(ics, { from: '2026-10-26T00:00:00Z', to: '2026-11-03T00:00:00Z', timeZone: 'Asia/Tokyo' })).toEqual([
      '2026-10-26T13:00:00.000Z',
      '2026-11-02T14:00:00.000Z'
    ]);
  });

  it('handles times that are skipped or happen twice', () => {
    const ics = calendar(vevent('UID:night', 'DTSTART;TZID=Europe/London:20260101T013000', 'RRULE:FREQ=DAILY'));
    // 01:30 does not exist on 29 March (02:30 instead) and happens twice on 25 October (the first one counts).
    expect(starts(ics, { from: '2026-03-28T00:00:00Z', to: '2026-03-30T12:00:00Z' })).toEqual([
      '2026-03-28T01:30:00.000Z',
      '2026-03-29T01:30:00.000Z',
      '2026-03-30T00:30:00.000Z'
    ]);
    expect(starts(ics, { from: '2026-10-24T12:00:00Z', to: '2026-10-26T12:00:00Z' })).toEqual([
      '2026-10-25T00:30:00.000Z',
      '2026-10-26T01:30:00.000Z'
    ]);
  });

  it.each([
    // The last evening in New York and the last morning in Tokyo are on another date in UTC.
    ['America/New_York', '20260301T210000', '20260313T010000Z', '2026-03-13T01:00:00.000Z'],
    ['Asia/Tokyo', '20260301T080000', '20260311T230000Z', '2026-03-11T23:00:00.000Z']
  ])('includes the last occurrence before UNTIL in %s', (timeZone, start, until, last) => {
    const ics = calendar(vevent('UID:until', `DTSTART;TZID=${timeZone}:${start}`, `RRULE:FREQ=DAILY;UNTIL=${until}`));
    expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2026-04-01T00:00:00Z' }).at(-1)).toBe(last);
  });

  it('uses the zone defined in the calendar when its name is not a standard one', () => {
    const zone = [
      'BEGIN:VTIMEZONE',
      'TZID:Example Office Time',
      'BEGIN:STANDARD',
      'DTSTART:19701025T030000',
      'TZOFFSETFROM:+0200',
      'TZOFFSETTO:+0100',
      'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
      'END:STANDARD',
      'BEGIN:DAYLIGHT',
      'DTSTART:19700329T020000',
      'TZOFFSETFROM:+0100',
      'TZOFFSETTO:+0200',
      'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
      'END:DAYLIGHT',
      'END:VTIMEZONE'
    ];
    const ics = calendar(
      zone,
      vevent('UID:office', 'DTSTART;TZID=Example Office Time:20200103T090000', 'RRULE:FREQ=WEEKLY', 'EXDATE:20260410T070000Z')
    );
    expect(starts(ics, { from: '2026-03-26T00:00:00Z', to: '2026-04-18T00:00:00Z', timeZone: 'Asia/Tokyo' })).toEqual([
      '2026-03-27T08:00:00.000Z',
      '2026-04-03T07:00:00.000Z',
      '2026-04-17T07:00:00.000Z'
    ]);
  });

  it('handles skipped and repeated times in a zone defined in the calendar', () => {
    const zone = [
      'BEGIN:VTIMEZONE',
      'TZID:Eastern Standard Time',
      'BEGIN:STANDARD',
      'DTSTART:16010101T020000',
      'TZOFFSETFROM:-0400',
      'TZOFFSETTO:-0500',
      'RRULE:FREQ=YEARLY;BYDAY=1SU;BYMONTH=11',
      'END:STANDARD',
      'BEGIN:DAYLIGHT',
      'DTSTART:16010101T020000',
      'TZOFFSETFROM:-0500',
      'TZOFFSETTO:-0400',
      'RRULE:FREQ=YEARLY;BYDAY=2SU;BYMONTH=3',
      'END:DAYLIGHT',
      'END:VTIMEZONE'
    ];
    const at = (time: string): string =>
      calendar(zone, vevent('UID:night', `DTSTART;TZID=Eastern Standard Time:20260105T${time}`, 'RRULE:FREQ=DAILY'));
    // 02:30 does not exist on 8 March, and 01:30 happens twice on 1 November.
    expect(starts(at('023000'), { from: '2026-03-07T00:00:00Z', to: '2026-03-10T00:00:00Z' })).toEqual([
      '2026-03-07T07:30:00.000Z',
      '2026-03-08T07:30:00.000Z',
      '2026-03-09T06:30:00.000Z'
    ]);
    expect(starts(at('013000'), { from: '2026-10-31T00:00:00Z', to: '2026-11-03T00:00:00Z' })).toEqual([
      '2026-10-31T05:30:00.000Z',
      '2026-11-01T05:30:00.000Z',
      '2026-11-02T06:30:00.000Z'
    ]);
  });

  it('shows an occurrence that is under way, and its own end', () => {
    const ics = calendar(
      vevent('UID:shift', 'DTSTART;TZID=Europe/London:20200101T220000', 'DTEND;TZID=Europe/London:20200102T060000', 'RRULE:FREQ=DAILY')
    );
    expect(read(ics, { from: '2026-03-11T03:00:00Z', to: '2026-03-11T12:00:00Z' })).toEqual([
      expect.objectContaining({ startsAt: '2026-03-10T22:00:00.000Z', endsAt: '2026-03-11T06:00:00.000Z' })
    ]);
  });
});

it('adds RDATE occurrences to the start of the series', () => {
  const ics = calendar(
    vevent(
      'UID:extra',
      'DTSTART;TZID=Europe/London:20260310T100000',
      'DURATION:PT1H',
      'RDATE;TZID=Europe/London:20260312T100000,20260402T100000',
      'RDATE;VALUE=PERIOD:20260315T100000Z/PT3H'
    )
  );
  expect(read(ics, { from: '2026-03-01T00:00:00Z', to: '2026-05-01T00:00:00Z' }).map(({ startsAt, endsAt }) => [startsAt, endsAt])).toEqual([
    ['2026-03-10T10:00:00.000Z', '2026-03-10T11:00:00.000Z'],
    ['2026-03-12T10:00:00.000Z', '2026-03-12T11:00:00.000Z'],
    ['2026-03-15T10:00:00.000Z', '2026-03-15T13:00:00.000Z'],
    ['2026-04-02T09:00:00.000Z', '2026-04-02T10:00:00.000Z']
  ]);
});

it('shows every event when several share a UID, each with its own id', () => {
  const ics = calendar(vevent('UID:same', 'DTSTART:20260311T090000Z'), vevent('UID:same', 'DTSTART:20260312T090000Z'));
  const events = read(ics, { from: '2026-03-01T00:00:00Z', to: '2026-04-01T00:00:00Z' });
  expect(events.map((event) => event.startsAt)).toEqual(['2026-03-11T09:00:00.000Z', '2026-03-12T09:00:00.000Z']);
  expect(new Set(events.map((event) => event.id)).size).toBe(2);
});

it('ignores a broken EXDATE on an event that does not repeat', () => {
  const ics = calendar(vevent('UID:once', 'DTSTART:20260311T090000Z', 'EXDATE:nonsense'));
  expect(starts(ics, { from: '2026-03-01T00:00:00Z', to: '2026-04-01T00:00:00Z' })).toEqual(['2026-03-11T09:00:00.000Z']);
});
