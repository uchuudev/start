import { XMLParser } from 'fast-xml-parser';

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
      // Servers match all-day and floating events in a zone of their own choosing, often UTC, so ask for a day more on
      // either side. The exact range is applied to the answer.
      body: calendarReportBody(new Date(start.getTime() - 86_400_000), new Date(end.getTime() + 86_400_000))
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
