import type { CardPayloads } from '../../src/types/cards';

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const gib = 1024 ** 3;

/** Made-up payloads for every server card, with dates relative to `now`. Never put real data here. */
export const samplePayloads = (now: Date): CardPayloads => {
  const at = (offsetMs: number): string => new Date(now.getTime() + offsetMs).toISOString();
  const updatedAt = at(0);
  /** Whole days, counted from today. They start at this machine's midnight, which is normally the browser's too. */
  const allDay = (first: number, last = first) => {
    const midnight = (offset: number): string => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).toISOString();
    const date = (offset: number): string => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset)).toISOString().slice(0, 10);
    return { allDay: true as const, startsAt: midnight(first), endsAt: midnight(last + 1), firstDay: date(first), lastDay: date(last) };
  };

  return {
    calendar: {
      status: 'ready',
      updatedAt,
      events: [
        { id: '1', title: 'Coffee with a friend', startsAt: at(2 * hour), endsAt: at(3 * hour), location: 'Example Café', allDay: false },
        {
          id: '2',
          title: 'A long event title that has to wrap onto a second line in a narrow card, and then be cut off',
          startsAt: at(26 * hour),
          endsAt: at(27 * hour),
          allDay: false
        },
        { id: '3', title: 'Public holiday', ...allDay(4) },
        { id: '5', title: 'Camping trip', location: 'Example Forest', ...allDay(6, 8) },
        { id: '4', title: 'Dentist', startsAt: at(9 * day), endsAt: at(9 * day + hour), location: '1 Example Street', allDay: false }
      ]
    },
    currency: {
      status: 'ready',
      message: `Rates for ${at(0).slice(0, 10)}`,
      updatedAt,
      base: { currency: 'GBP', symbol: '£', amount: '£1.00' },
      rates: [
        { currency: 'USD', symbol: '$', amount: '$1.30', rate: 1.3 },
        { currency: 'JPY', symbol: '¥', amount: '¥200', rate: 200 },
        { currency: 'EUR', symbol: '€', amount: '€1.20', rate: 1.2 }
      ]
    },
    wanikani: {
      status: 'ready',
      updatedAt,
      reviewsAvailable: 42,
      lessonsAvailable: 5,
      nextReviewsAt: at(hour),
      upcomingReviews: [
        { availableAt: at(hour), count: 12 },
        { availableAt: at(5 * hour), count: 30 },
        { availableAt: at(day), count: 7 }
      ]
    },
    server: {
      status: 'ready',
      updatedAt,
      hostname: 'example-host',
      platform: 'linux',
      arch: 'x64',
      uptimeSeconds: 12 * 86_400 + 5 * 3_600,
      loadAverage: [0.42, 0.55, 0.61],
      cpuCount: 8,
      cpuModel: 'Example CPU 8-Core Processor',
      memory: { total: 32 * gib, free: 20 * gib, used: 12 * gib, usedPercent: 38 },
      disk: { mount: '/', total: 500 * gib, used: 310 * gib, available: 190 * gib, usedPercent: 62 },
      temperatureCelsius: 48.5,
      nodeVersion: 'v24.0.0'
    },
    coolify: {
      status: 'ready',
      updatedAt,
      apps: [
        { id: '1', kind: 'application', name: 'blog', status: 'running', health: 'healthy', state: 'up', url: 'https://blog.example.com', branch: 'main' },
        {
          id: '2',
          kind: 'application',
          name: 'an-application-with-a-very-long-name',
          status: 'running',
          health: 'unhealthy',
          state: 'degraded',
          url: 'https://long-name.example.com',
          branch: 'feature/long-branch-name'
        },
        { id: '3', kind: 'service', name: 'database', status: 'exited', state: 'down' },
        { id: '4', kind: 'service', name: 'queue', status: 'unknown', state: 'unknown' }
      ]
    }
  };
};
