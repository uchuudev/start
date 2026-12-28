import { XMLParser } from 'fast-xml-parser';

import { cardOptionFields } from '../../src/settings/option-fields';
import type { CalendarEvent, CalendarSection } from '../../src/types/dashboard';

import { eventsFromIcs, normalizeTimeZone } from './calendar-events';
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

/** The child elements with this name, whatever their namespace prefix. */
const childrenNamed = (parent: unknown, localName: string): unknown[] =>
  typeof parent === 'object' && parent !== null
    ? Object.entries(parent).flatMap(([key, child]) => (key.split(':').pop() === localName ? (child as unknown) : []))
    : [];

/** Every element with this name, at any depth. */
const elementsNamed = (parent: unknown, localName: string): unknown[] =>
  typeof parent === 'object' && parent !== null
    ? [...childrenNamed(parent, localName), ...Object.values(parent).flat().flatMap((child) => elementsNamed(child, localName))]
    : [];

/** True for the answer about the calendar itself, which some servers send along with its events. */
const isCalendarItself = (response: unknown): boolean =>
  childrenNamed(response, 'href').some((href) => typeof href === 'string' && href.trim().endsWith('/')) &&
  // A failure status here means the server left events out.
  !childrenNamed(response, 'status').some((status) => typeof status === 'string' && !/^\S+\s+2/.test(status.trim()));

export type CalendarRead = {
  events: CalendarEvent[];
  /** How many calendar objects or events could not be read. */
  unreadable: number;
};

/** Reads the events of a CalDAV `multistatus` REPORT response, and counts what it could not read. */
export const parseCalendarMultistatus = (
  xml: string,
  rangeStart: Date,
  rangeEnd: Date,
  timeZone: string
): CalendarRead => {
  const parser = new XMLParser({
    // Without attributes, an element with only text is always a plain string.
    ignoreAttributes: true,
    parseTagValue: false,
    // Also decodes numeric references, such as `&#13;` for a line end.
    htmlEntities: true
  });
  const [multistatus] = childrenNamed(parser.parse(xml), 'multistatus');
  // The parser accepts an answer that was cut off, so look for the end too: a closing tag, or a tag that closes itself.
  if (multistatus === undefined || !/<\/(?:[^\s<>:]+:)?multistatus\s*>|<(?:[^\s<>:/]+:)?multistatus(?:\s[^<>]*)?\/>/.test(xml)) {
    throw new ServiceError('The calendar server sent an unexpected answer. Check FASTMAIL_CALDAV_URL.');
  }

  let unreadable = 0;
  const events = childrenNamed(multistatus, 'response').flatMap((response) => {
    const objects = elementsNamed(response, 'calendar-data').filter((data) => data !== '');
    if (!objects.length && !isCalendarItself(response)) {
      unreadable += 1;
    }

    return objects.flatMap((ics) => {
      try {
        return eventsFromIcs(ics as string, rangeStart, rangeEnd, timeZone, () => {
          unreadable += 1;
        });
      } catch {
        unreadable += 1;
        return [];
      }
    });
  });

  return { events, unreadable };
};

const fetchCalendarUrl = async (
  url: string,
  username: string,
  password: string,
  start: Date,
  end: Date,
  timeZone: string,
  signal?: AbortSignal
): Promise<CalendarRead> => {
  const xml = await withTimeout(
    async (requestSignal) => {
      const response = await fetch(url, {
        method: 'REPORT',
        signal: requestSignal,
        headers: {
          Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
          Depth: '1',
          'Content-Type': 'application/xml; charset=utf-8',
          Accept: 'application/xml,text/xml'
        },
        // Servers match all-day and floating events in a zone of their own choosing, often UTC, so ask for a day more on
        // either side. The exact range is applied to the answer.
        body: calendarReportBody(new Date(start.getTime() - 86_400_000), new Date(end.getTime() + 86_400_000))
      });
      if (response.status === 401 || response.status === 403) {
        throw new ServiceError(
          `The calendar server rejected the login (HTTP ${response.status}). Check FASTMAIL_CALDAV_USERNAME and FASTMAIL_CALDAV_PASSWORD (use an app password).`
        );
      }
      if (response.status === 404) {
        throw new ServiceError('Calendar not found (HTTP 404). Check FASTMAIL_CALDAV_URL.');
      }
      await ensureOk(response, 'Fastmail CalDAV request');
      return response.text();
    },
    12_000,
    signal
  );

  return parseCalendarMultistatus(xml, start, end, timeZone);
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

const clamp = (value: number, { min, max }: { min: number; max: number }): number => Math.min(max, Math.max(min, value));

/** Look-ahead and event limit from `FASTMAIL_CALENDAR_*`, with defaults, kept within the limits of the settings form. */
export const calendarDefaults = (env: CardEnv): { lookAheadDays: number; limit: number } => ({
  lookAheadDays: clamp(getEnvNumber('FASTMAIL_CALENDAR_LOOKAHEAD_DAYS', 31, env), cardOptionFields.calendar.lookAheadDays),
  limit: clamp(getEnvNumber('FASTMAIL_CALENDAR_LIMIT', 6, env), cardOptionFields.calendar.limit)
});

/** One of each event: an invitation accepted in two calendars has the same id and start in both. */
const withoutCopies = (events: CalendarEvent[]): CalendarEvent[] => {
  const seen = new Set<string>();
  return events.filter(({ id, startsAt }) => {
    const key = `${id} ${startsAt}`;
    return !seen.has(key) && seen.add(key);
  });
};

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

  const calendars = await Promise.all(urls.map((url) => fetchCalendarUrl(url, username, password, now, end, timeZone, signal)));
  const unreadable = calendars.reduce((total, calendar) => total + calendar.unreadable, 0);
  if (unreadable) {
    console.warn(`Calendar: ${unreadable} calendar object(s) could not be read.`);
  }

  const events = withoutCopies(calendars.flatMap((calendar) => calendar.events))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, limit);

  return {
    ...readyMeta(),
    ...(unreadable ? { message: 'Some events could not be read and may be missing from this list.' } : {}),
    events
  };
};
