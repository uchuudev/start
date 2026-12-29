import ICAL from 'ical.js';

import type { CalendarEvent } from '../../src/types/dashboard';

/**
 * Turns one iCalendar object into the events that overlap a time range.
 *
 * Repeats are worked out in the series' own wall-clock time and only then turned into instants, so "every day at
 * 09:00" stays at 09:00 through daylight-saving changes. A "wall" value below is such a wall-clock time, stored as if
 * it were UTC milliseconds.
 */

const DAY_MS = 86_400_000;

/** Upper bound on the steps through one rule, so an absurd rule cannot stall the server. */
const MAX_RULE_STEPS = 200_000;

/** Repeat steps with a fixed wall-clock length. Months and years vary. */
const FIXED_STEP_MS: Record<string, number | undefined> = {
  SECONDLY: 1000,
  MINUTELY: 60_000,
  HOURLY: 3_600_000,
  DAILY: DAY_MS,
  WEEKLY: 7 * DAY_MS
};

/** An IANA zone name, or a `VTIMEZONE` from the calendar for names that `Intl` does not know. */
type Zone = string | ICAL.Timezone;

type Moment = { wall: number; zone: Zone; isDate: boolean };

/** Days follow the calendar (a day can last 23 or 25 hours); milliseconds are exact. */
type Length = { days: number; ms: number };

type EventDetails = { title: string; location?: string; start: Moment; length: Length };

type Override = {
  original: Moment;
  sequence: number;
  /** Applies to every later occurrence too (`RANGE=THISANDFUTURE`). */
  andFuture: boolean;
  /** `undefined` when the occurrence is cancelled. */
  details?: EventDetails;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

const getFormatter = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
};

const isValidTimeZone = (timeZone: string | undefined): timeZone is string => {
  if (!timeZone) {
    return false;
  }

  try {
    getFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
};

const getServerTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export const normalizeTimeZone = (timeZone: string | undefined): string => (isValidTimeZone(timeZone) ? timeZone : getServerTimeZone());

const wallOf = (time: ICAL.Time): number => Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second);

/** A time without a zone, which is how rules are expanded. */
const floatingTime = (wall: number, isDate: boolean): ICAL.Time => {
  const date = new Date(wall);
  return new ICAL.Time(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      isDate
    },
    ICAL.Timezone.localTimezone
  );
};

const intlOffset = (timeZone: string, instant: number): number => {
  const parts = getFormatter(timeZone).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number.parseInt(parts.find((part) => part.type === type)?.value ?? '0', 10);

  return Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second')) - instant;
};

const embeddedOffset = (zone: ICAL.Timezone, wall: number): number => zone.utcOffset(floatingTime(wall, false)) * 1000;

/**
 * A time that happens twice is the first one, and a time the clocks skip uses the offset from before the change
 * (RFC 5545, section 3.3.5).
 */
const toInstant = (wall: number, zone: Zone): number => {
  if (typeof zone !== 'string') {
    // ical.js switches at the start of the skipped or repeated hour; looking back by its length moves that to the end.
    const change = Math.abs(embeddedOffset(zone, wall + DAY_MS) - embeddedOffset(zone, wall - DAY_MS));
    return wall - embeddedOffset(zone, wall - change);
  }

  // The offsets on either side of any clock change near this time.
  const before = intlOffset(zone, wall - DAY_MS);
  const after = intlOffset(zone, wall + DAY_MS);
  const offset = [before, after].find((candidate) => intlOffset(zone, wall - candidate) === candidate) ?? before;
  return wall - offset;
};

const toWall = (instant: number, zone: Zone): number => {
  if (typeof zone === 'string') {
    return instant + intlOffset(zone, instant);
  }

  const before = instant + embeddedOffset(zone, instant - DAY_MS);
  // Only the second pass through a repeated hour matches neither, and that is after the change.
  return toInstant(before, zone) === instant ? before : instant + embeddedOffset(zone, instant + DAY_MS);
};

const instantOf = (moment: Moment): number => toInstant(moment.wall, moment.zone);

const readMoment = (property: ICAL.Property, time: ICAL.Time, fallbackZone: Zone): Moment => {
  const moment = (zone: Zone): Moment => ({ wall: wallOf(time), zone, isDate: time.isDate });
  if (time.isDate) {
    return moment(fallbackZone);
  }
  if (time.zone === ICAL.Timezone.utcTimezone) {
    return moment('UTC');
  }

  const embedded = time.zone && time.zone !== ICAL.Timezone.localTimezone ? time.zone : undefined;
  const name = property.getFirstParameter('tzid');
  // Short names such as "EST" can mean something else to Intl than to the calendar that defines them.
  if (isValidTimeZone(name) && (name.includes('/') || !embedded)) {
    return moment(name);
  }
  return moment(embedded ?? fallbackZone);
};

/** Every value of a date property, which can be repeated and can hold lists and (for `RDATE`) periods. */
const readMoments = (vevent: ICAL.Component, name: string, fallbackZone: Zone): { moment: Moment; length?: Length }[] =>
  vevent.getAllProperties(name).flatMap((property) =>
    property.getValues().flatMap((value: unknown) => {
      if (value instanceof ICAL.Time) {
        return [{ moment: readMoment(property, value, fallbackZone) }];
      }
      if (value instanceof ICAL.Period) {
        const moment = readMoment(property, value.start, fallbackZone);
        const length = value.end
          ? lengthBetween(moment, readMoment(property, value.end, moment.zone))
          : lengthOfDuration(value.duration, false);
        return [{ moment, length }];
      }
      return [];
    })
  );

const lengthBetween = (start: Moment, end: Moment): Length =>
  start.isDate
    ? { days: Math.max(1, Math.floor((end.wall - start.wall) / DAY_MS)), ms: 0 }
    : { days: 0, ms: Math.max(0, instantOf(end) - instantOf(start)) };

const lengthOfDuration = (duration: ICAL.Duration, isDate: boolean): Length => {
  const sign = duration.isNegative ? 0 : 1;
  const days = sign * (duration.weeks * 7 + duration.days);
  return isDate
    ? { days: Math.max(1, days), ms: 0 }
    : { days, ms: sign * (duration.hours * 3600 + duration.minutes * 60 + duration.seconds) * 1000 };
};

const readLength = (vevent: ICAL.Component, start: Moment): Length => {
  const endProperty = vevent.getFirstProperty('dtend');
  const end: unknown = endProperty?.getFirstValue();
  if (endProperty && end instanceof ICAL.Time) {
    return lengthBetween(start, readMoment(endProperty, end, start.zone));
  }

  const duration: unknown = vevent.getFirstPropertyValue('duration');
  if (duration instanceof ICAL.Duration) {
    return lengthOfDuration(duration, start.isDate);
  }
  return { days: start.isDate ? 1 : 0, ms: 0 };
};

const endOf = (start: Moment, length: Length): number =>
  (length.days ? toInstant(start.wall + length.days * DAY_MS, start.zone) : instantOf(start)) + length.ms;

const dayOf = (wall: number): string => new Date(wall).toISOString().slice(0, 10);

const readText = (vevent: ICAL.Component, name: string): string | undefined => {
  const value: unknown = vevent.getFirstPropertyValue(name);
  return typeof value === 'string' ? value.trim() || undefined : undefined;
};

const isCancelled = (vevent: ICAL.Component): boolean => readText(vevent, 'status')?.toUpperCase() === 'CANCELLED';

const readDetails = (vevent: ICAL.Component, fallbackZone: Zone): EventDetails | undefined => {
  const start = readMoments(vevent, 'dtstart', fallbackZone)[0]?.moment;
  return (
    start && {
      title: readText(vevent, 'summary') ?? '(untitled)',
      location: readText(vevent, 'location'),
      start,
      length: readLength(vevent, start)
    }
  );
};

/** The day an all-day series means by a time. Some calendars write local midnight in UTC, which can be the day before. */
const allDayWall = (moment: Moment, zone: Zone): number =>
  moment.zone === 'UTC' && moment.wall % DAY_MS !== 0 ? toWall(moment.wall, zone) : moment.wall;

const daySlot = (moment: Moment): string => `day ${Math.floor(moment.wall / DAY_MS)}`;

/** Identifies an occurrence that `EXDATE` or `RECURRENCE-ID` points at, whichever zone or form it is written in. */
const slotOf = (moment: Moment, series: Moment | undefined): string => {
  if (series?.isDate && !moment.isDate) {
    return daySlot({ ...moment, wall: allDayWall(moment, series.zone) });
  }
  return moment.isDate ? daySlot(moment) : `instant ${instantOf(moment)}`;
};

/** The result of `read`, or `undefined` when it throws, as ical.js does for values it cannot parse. */
const attempt = <T>(read: () => T): T | undefined => {
  try {
    return read();
  } catch {
    return undefined;
  }
};

/** The changed and cancelled occurrences of a series, by slot. The newest version of each wins. */
const readOverrides = (
  vevents: ICAL.Component[],
  series: Moment | undefined,
  timeZone: string,
  onUnreadable: () => void
): Map<string, Override> => {
  const overrides = new Map<string, Override>();

  /** An unreadable change still replaces its occurrence, whose old time would be wrong. */
  const readChange = (vevent: ICAL.Component): EventDetails | undefined => {
    if (isCancelled(vevent)) {
      return undefined;
    }
    const details = attempt(() => readDetails(vevent, timeZone));
    if (!details) {
      onUnreadable();
    }
    return details;
  };

  for (const vevent of vevents) {
    const original = attempt(() => readMoments(vevent, 'recurrence-id', series?.zone ?? timeZone)[0]?.moment);
    if (!original) {
      onUnreadable();
      continue;
    }

    const slot = slotOf(original, series);
    const sequence = Number(vevent.getFirstPropertyValue('sequence') ?? 0);
    if (sequence >= (overrides.get(slot)?.sequence ?? 0)) {
      overrides.set(slot, {
        original,
        sequence,
        andFuture: vevent.getFirstProperty('recurrence-id')?.getFirstParameter('range')?.toUpperCase() === 'THISANDFUTURE',
        details: readChange(vevent)
      });
    }
  }

  return overrides;
};

/** Wall-clock starts that a rule produces between two wall-clock times. */
const expandRule = (source: ICAL.Recur, start: Moment, from: number, to: number, onUnreadable: () => void): number[] => {
  const rule = source.clone();
  // Counted below, because ical.js also counts occurrences that are left out here.
  rule.count = null;
  let last = to;
  if (rule.until) {
    // UNTIL is normally in UTC, but the rule runs in the series' wall-clock time.
    const isUtc = rule.until.zone === ICAL.Timezone.utcTimezone;
    let until = wallOf(rule.until);
    if (!start.isDate && rule.until.isDate) {
      until += DAY_MS - 1000;
    } else if (isUtc) {
      until = start.isDate ? allDayWall({ wall: until, zone: 'UTC', isDate: false }, start.zone) : toWall(until, start.zone);
    }
    last = Math.min(last, until);
  }
  // Also set for endless rules: ical.js tries every year up to 20000 without it.
  rule.until = floatingTime(last, false);

  const startDate = new Date(start.wall);
  if (rule.freq === 'YEARLY' && startDate.getUTCMonth() === 1 && startDate.getUTCDate() === 29 && !Object.keys(rule.parts).length) {
    // Years without a 29 February are skipped (RFC 5545, section 3.3.10). ical.js gives 1 March, which this leaves out.
    rule.setComponent('BYMONTH', [2]);
  }

  // Jump close to the range instead of walking there from the start. COUNT has to be counted from the start.
  let first = start.wall;
  const unit = FIXED_STEP_MS[rule.freq] ?? 0;
  const step = unit * rule.interval;
  if (step && !source.count && !(start.isDate && step < DAY_MS)) {
    first += Math.max(0, Math.floor((from - first) / step) - 1) * step;
  }

  // ical.js steps through a long interval a day or a year at a time. Any interval that leaves the range is long enough.
  rule.interval = Math.min(rule.interval, Math.max(1, Math.ceil((to - first) / (unit || 28 * DAY_MS)) + 1));

  const walls: number[] = [];
  const iterator = rule.iterator(floatingTime(first, start.isDate));
  const months = rule.parts.BYMONTH as number[] | undefined;

  // ical.js looks for the next match without a limit, and some rules have none (30 February). Past the range, or after
  // too many steps, any time will do: it ends the loop below.
  let steps = 0;
  const matches = iterator.check_contracting_rules.bind(iterator);
  iterator.check_contracting_rules = () => {
    steps += 1;
    return steps > MAX_RULE_STEPS || wallOf(iterator.last) > to || matches();
  };

  let remaining = source.count ?? Number.POSITIVE_INFINITY;
  let startCounted = false;
  while (steps <= MAX_RULE_STEPS) {
    const next = iterator.next() as ICAL.Time | null;
    if (!next || steps > MAX_RULE_STEPS) {
      break;
    }

    const wall = wallOf(next);
    if (wall > to) {
      break;
    }
    if (unit && rule.freq !== 'WEEKLY' && (Math.floor(wall / unit) - Math.floor(start.wall / unit)) % rule.interval) {
      // ical.js forgets INTERVAL when, for example, an hourly rule also has BYHOUR.
      continue;
    }
    if (months && !months.includes(next.month)) {
      // ical.js turns 31 April into 1 May.
      continue;
    }
    if (!startCounted && wall !== start.wall) {
      // The start is an occurrence, and counts as one, even when the rule does not match it.
      remaining -= 1;
    }
    startCounted = true;
    if (remaining <= 0) {
      break;
    }
    remaining -= 1;
    if (wall >= from) {
      walls.push(wall);
    }
  }
  if (steps > MAX_RULE_STEPS) {
    onUnreadable();
  }

  return walls;
};

/** Throws when the object as a whole cannot be read; calls `onUnreadable` for each event in it that cannot. */
export const eventsFromIcs = (
  ics: string,
  rangeStart: Date,
  rangeEnd: Date,
  timeZone: string,
  onUnreadable: () => void = () => undefined
): CalendarEvent[] => {
  const component = new ICAL.Component(ICAL.parse(ics) as unknown[]);
  // ical.js accepts any text with a BEGIN and an END. An object without events is fine only when it holds something else.
  if (component.name !== 'vcalendar' || !component.getAllSubcomponents().some(({ name }) => name !== 'vtimezone')) {
    throw new Error('Not a calendar object');
  }
  const output: CalendarEvent[] = [];
  const ids = new Set<string>();

  const add = (details: EventDetails, start: Moment, length: Length, id: string): void => {
    const startsAt = instantOf(start);
    const endsAt = endOf(start, length);
    if (startsAt > rangeEnd.getTime() || (endsAt <= rangeStart.getTime() && startsAt < rangeStart.getTime()) || ids.has(id)) {
      return;
    }
    ids.add(id);

    output.push({
      id,
      title: details.title,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      location: details.location,
      ...(start.isDate
        ? { allDay: true, firstDay: dayOf(start.wall), lastDay: dayOf(start.wall + (Math.max(1, length.days) - 1) * DAY_MS) }
        : { allDay: false })
    });
  };

  const expandSeries = (uid: string | undefined, master: ICAL.Component | undefined, changes: ICAL.Component[], sharesUid = false): void => {
    const details = master && readDetails(master, timeZone);
    const overrides = readOverrides(changes, details?.start, timeZone, onUnreadable);
    const idAt = (instant: number): string => `${uid ?? details?.title ?? ''}-${new Date(instant).toISOString()}`;

    // Changed occurrences stand on their own: they can move into the range from far outside it.
    for (const { original, details: changed } of overrides.values()) {
      if (changed) {
        add(changed, changed.start, changed.length, idAt(instantOf(original)));
      }
    }

    if (!master) {
      return;
    }
    if (!details) {
      onUnreadable();
      return;
    }

    const { start, length } = details;
    const futureChanges = [...overrides.values()]
      .filter((override) => override.andFuture)
      .map((override) => {
        const since = instantOf(override.original);
        const changed = override.details;
        return { since, changed, shift: changed ? changed.start.wall - toWall(since, changed.start.zone) : 0 };
      })
      .sort((a, b) => b.since - a.since);

    // Wide enough for any zone offset, for occurrences already under way, and for moved ones.
    const reach = (value: Length): number => value.days * DAY_MS + value.ms;
    const margin =
      2 * DAY_MS +
      Math.max(reach(length), ...futureChanges.map(({ changed, shift }) => Math.abs(shift) + (changed ? reach(changed.length) : 0)));
    const from = rangeStart.getTime() - margin;
    const to = rangeEnd.getTime() + margin;

    const rules = master.getAllProperties('rrule').map((property) => property.getFirstValue() as unknown as ICAL.Recur);
    const extraDates = readMoments(master, 'rdate', start.zone);
    const isRecurring = rules.length > 0 || extraDates.length > 0;
    const skipped = new Set([
      ...overrides.keys(),
      ...(isRecurring ? readMoments(master, 'exdate', start.zone).map(({ moment }) => slotOf(moment, start)) : [])
    ]);
    const occurrences: { wall: number; length?: Length }[] = [
      { wall: start.wall },
      ...rules.flatMap((rule) => expandRule(rule, start, from, to, onUnreadable)).map((wall) => ({ wall })),
      ...extraDates.map((extra) => ({
        wall: start.isDate ? extra.moment.wall : toWall(instantOf(extra.moment), start.zone),
        length: extra.length
      }))
    ];

    const seen = new Set<number>();
    for (const occurrence of occurrences) {
      const moment: Moment = { ...start, wall: occurrence.wall };
      if (moment.wall < from - (occurrence.length ? reach(occurrence.length) : 0) || moment.wall > to) {
        continue;
      }

      const instant = instantOf(moment);
      if (seen.has(instant) || skipped.has(daySlot(moment)) || skipped.has(`instant ${instant}`)) {
        continue;
      }
      seen.add(instant);

      const id = isRecurring || sharesUid ? idAt(instant) : (uid ?? idAt(instant));
      const future = futureChanges.find(({ since }) => since <= instant);
      if (!future) {
        add(details, moment, occurrence.length ?? length, id);
      } else if (future.changed) {
        const { start: changedStart, length: changedLength } = future.changed;
        const wall = toWall(instant, changedStart.zone) + future.shift;
        // A clock change between the two can leave an all-day start an hour from its midnight.
        add(future.changed, { ...changedStart, wall: changedStart.isDate ? Math.round(wall / DAY_MS) * DAY_MS : wall }, changedLength, id);
      }
    }
  };

  /** One unreadable event must not take the others in the object with it. */
  const addSeries = (...series: Parameters<typeof expandSeries>): void => {
    try {
      expandSeries(...series);
    } catch {
      onUnreadable();
    }
  };

  // A series and its changed occurrences are separate VEVENTs that share a UID.
  const series = new Map<string, { masters: ICAL.Component[]; changes: ICAL.Component[] }>();
  for (const vevent of component.getAllSubcomponents('vevent')) {
    const uid = readText(vevent, 'uid');
    if (!uid) {
      if (!isCancelled(vevent)) {
        addSeries(undefined, vevent, []);
      }
      continue;
    }

    const group = series.get(uid) ?? { masters: [], changes: [] };
    (vevent.hasProperty('recurrence-id') ? group.changes : group.masters).push(vevent);
    series.set(uid, group);
  }

  for (const [uid, { masters, changes }] of series) {
    if (!masters.length) {
      // Without its series (an invitation to one occurrence only), a changed occurrence is an ordinary event.
      addSeries(uid, undefined, changes);
    }
    for (const master of masters.filter((candidate) => !isCancelled(candidate))) {
      addSeries(uid, master, changes, masters.length > 1);
    }
  }

  return output;
};
