import ICAL from 'ical.js';
import { XMLParser } from 'fast-xml-parser';

import type { CalendarEvent, CalendarSection } from '../../src/types/dashboard';

import { ensureOk, getEnv, getEnvNumber, readyMeta, ServiceError, withTimeout, type CardEnv } from './shared';

const getCalendarUrls = (env: CardEnv): string[] => {
  const urls = getEnv('FASTMAIL_CALDAV_URLS', env) ?? getEnv('FASTMAIL_CALDAV_URL', env);
  if (!urls) {
    return [];
  }

  return urls
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);
};

const getServerTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const isValidTimeZone = (timeZone: string | undefined): timeZone is string => {
  if (!timeZone) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-GB', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
};

export const normalizeTimeZone = (timeZone: string | undefined): string => (isValidTimeZone(timeZone) ? timeZone : getServerTimeZone());

const getTimeZoneOffsetMs = (timeZone: string, date: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number.parseInt(parts.find((part) => part.type === type)?.value ?? '0', 10);
  const zonedAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));

  return zonedAsUtc - date.getTime();
};

export const zonedTimeToDate = (time: ICAL.Time, timeZone: string): Date => {
  let utcTime = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second);
  const offset = getTimeZoneOffsetMs(timeZone, new Date(utcTime));
  utcTime -= offset;

  const nextOffset = getTimeZoneOffsetMs(timeZone, new Date(utcTime));
  if (nextOffset !== offset) {
    utcTime += offset - nextOffset;
  }

  return new Date(utcTime);
};

const getPropertyTimeZone = (event: ICAL.Event, propertyName: 'dtstart' | 'dtend', fallbackTimeZone: string): string => {
  const property = event.component.getFirstProperty(propertyName);
  const timeZoneParameter = property?.getParameter('tzid');

  return typeof timeZoneParameter === 'string' && isValidTimeZone(timeZoneParameter) ? timeZoneParameter : fallbackTimeZone;
};

const getEventTime = (event: ICAL.Event, propertyName: 'dtstart' | 'dtend', fallbackTimeZone: string): Date | undefined => {
  const time = propertyName === 'dtstart' ? event.startDate : event.endDate;
  if (!time) {
    return undefined;
  }

  return time.zone === ICAL.Timezone.localTimezone ? zonedTimeToDate(time, getPropertyTimeZone(event, propertyName, fallbackTimeZone)) : time.toJSDate();
};

export const calendarReportBody = (start: Date, end: Date): string => {
  const format = (date: Date): string => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag />
    <c:calendar-data />
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT">
        <c:time-range start="${format(start)}" end="${format(end)}" />
      </c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`;
};

const findValuesByLocalName = (value: unknown, localName: string, results: string[] = []): string[] => {
  if (typeof value !== 'object' || value === null) {
    return results;
  }

  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key.split(':').pop() === localName && typeof child === 'string') {
      results.push(child);
      continue;
    }

    if (Array.isArray(child)) {
      child.forEach((item) => findValuesByLocalName(item, localName, results));
    } else {
      findValuesByLocalName(child, localName, results);
    }
  }

  return results;
};

const getEventEnd = (event: ICAL.Event, start: Date, timeZone: string): string | undefined => {
  const duration = event.duration?.toSeconds() ?? 0;
  if (duration > 0) {
    return new Date(start.getTime() + duration * 1000).toISOString();
  }

  const end = getEventTime(event, 'dtend', timeZone);
  return end ? end.toISOString() : undefined;
};

export const eventsFromIcs = (ics: string, rangeStart: Date, rangeEnd: Date, timeZone: string): CalendarEvent[] => {
  const component = new ICAL.Component(ICAL.parse(ics));
  const events = component.getAllSubcomponents('vevent');
  const output: CalendarEvent[] = [];

  for (const vevent of events) {
    const event = new ICAL.Event(vevent);
    const title = event.summary?.trim() || '(untitled)';
    const location = event.location?.trim() || undefined;
    const isAllDay = event.startDate?.isDate === true;

    if (event.isRecurring()) {
      const iterator = event.iterator();
      let next = iterator.next();
      let count = 0;
      const eventTimeZone = getPropertyTimeZone(event, 'dtstart', timeZone);

      while (next && count < 200) {
        const startsAt = next.zone === ICAL.Timezone.localTimezone ? zonedTimeToDate(next, eventTimeZone) : next.toJSDate();
        if (startsAt > rangeEnd) {
          break;
        }

        if (startsAt >= rangeStart) {
          output.push({
            id: `${event.uid}-${startsAt.toISOString()}`,
            title,
            startsAt: startsAt.toISOString(),
            endsAt: getEventEnd(event, startsAt, timeZone),
            location,
            allDay: isAllDay
          });
        }

        next = iterator.next();
        count += 1;
      }

      continue;
    }

    const startsAt = getEventTime(event, 'dtstart', timeZone);
    const endsAt = getEventTime(event, 'dtend', timeZone);
    if (!startsAt || startsAt > rangeEnd || (endsAt && endsAt < rangeStart)) {
      continue;
    }

    output.push({
      id: event.uid || `${title}-${startsAt.toISOString()}`,
      title,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt?.toISOString(),
      location,
      allDay: isAllDay
    });
  }

  return output;
};

/** Extracts events from a CalDAV `multistatus` REPORT response. Broken calendar objects are skipped. */
export const parseCalendarMultistatus = (
  xml: string,
  rangeStart: Date,
  rangeEnd: Date,
  timeZone: string
): CalendarEvent[] => {
  const parser = new XMLParser({
    ignoreAttributes: false,
    textNodeName: '#text'
  });
  const parsed = parser.parse(xml) as unknown;

  return findValuesByLocalName(parsed, 'calendar-data').flatMap((ics) => {
    try {
      return eventsFromIcs(ics, rangeStart, rangeEnd, timeZone);
    } catch {
      return [];
    }
  });
};

const fetchCalendarUrl = async (
  url: string,
  username: string,
  password: string,
  start: Date,
  end: Date,
  timeZone: string,
  signal?: AbortSignal
): Promise<CalendarEvent[]> => {
  const response = await withTimeout((requestSignal) =>
    fetch(url, {
      method: 'REPORT',
      signal: requestSignal,
      headers: {
        Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
        Depth: '1',
        'Content-Type': 'application/xml; charset=utf-8',
        Accept: 'application/xml,text/xml'
      },
      body: calendarReportBody(start, end)
    }),
    12_000,
    signal
  );
  if (response.status === 401 || response.status === 403) {
    throw new ServiceError(
      `The calendar server rejected the login (HTTP ${response.status}). Check FASTMAIL_CALDAV_USERNAME and FASTMAIL_CALDAV_PASSWORD (use an app password).`
    );
  }
  if (response.status === 404) {
    throw new ServiceError('Calendar not found (HTTP 404). Check FASTMAIL_CALDAV_URL.');
  }
  await ensureOk(response, 'Fastmail CalDAV request');

  return parseCalendarMultistatus(await response.text(), start, end, timeZone);
};

export type CalendarConfig = {
  username: string;
  password: string;
  urls: string[];
};

/** CalDAV login and calendar URLs from env, or `undefined` when any of them is missing. */
export const calendarConfig = (env: CardEnv): CalendarConfig | undefined => {
  const username = getEnv('FASTMAIL_CALDAV_USERNAME', env) ?? getEnv('FASTMAIL_EMAIL', env);
  const password = getEnv('FASTMAIL_CALDAV_PASSWORD', env);
  const urls = getCalendarUrls(env);

  return username && password && urls.length ? { username, password, urls } : undefined;
};

/** Look-ahead and event limit from `FASTMAIL_CALENDAR_*`, with defaults. */
export const calendarDefaults = (env: CardEnv): { lookAheadDays: number; limit: number } => ({
  lookAheadDays: getEnvNumber('FASTMAIL_CALENDAR_LOOKAHEAD_DAYS', 31, env),
  limit: getEnvNumber('FASTMAIL_CALENDAR_LIMIT', 6, env)
});

/** Loads the next events from every configured calendar. Throws on failure. */
export const loadCalendar = async (
  { username, password, urls }: CalendarConfig,
  { lookAheadDays, limit }: { lookAheadDays: number; limit: number },
  requestedTimeZone: string | undefined,
  signal?: AbortSignal
): Promise<CalendarSection> => {
  const timeZone = normalizeTimeZone(requestedTimeZone);
  const now = new Date();
  const end = new Date(now.getTime() + lookAheadDays * 86_400_000);

  const events = (
    await Promise.all(urls.map((url) => fetchCalendarUrl(url, username, password, now, end, timeZone, signal)))
  )
    .flat()
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, limit);

  return {
    ...readyMeta(),
    events
  };
};
