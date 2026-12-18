import os from 'node:os';

import type {
  CoolifySection,
  CurrencySection,
  DashboardPayload,
  FastmailSection,
  SystemSection,
  WanikaniSection
} from '../src/types/dashboard';

import { getCoolify } from './services/coolify';
import { baseCurrency, getCurrency } from './services/currency';
import { getFastmail } from './services/fastmail';
import { getSystem } from './services/system';
import { getWanikani } from './services/wanikani';

/**
 * Resolves with `run`, or with `fallback()` when `run` rejects or takes longer than `timeoutMs`.
 * A slow or broken upstream must never take the whole dashboard down.
 */
export const sectionTimeout = async <T>(
  name: string,
  run: () => Promise<T>,
  fallback: (reason: 'timeout' | 'error') => T,
  timeoutMs = 8_000
): Promise<T> => {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<'timeout'>((resolve) => {
    timeout = setTimeout(() => resolve('timeout'), timeoutMs);
  });

  try {
    const result = await Promise.race([run(), deadline]);
    if (result === 'timeout') {
      console.error(`${name} timed out after ${timeoutMs}ms`);
      return fallback('timeout');
    }

    return result;
  } catch (error) {
    console.error(`${name} failed`, error);
    return fallback('error');
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
};

const failureMessage = (label: string, reason: 'timeout' | 'error'): string =>
  reason === 'timeout' ? `${label} timed out.` : `${label} failed to load.`;

const unavailableCurrency = (reason: 'timeout' | 'error'): CurrencySection => ({
  status: 'error',
  message: failureMessage('Currency rates', reason),
  updatedAt: new Date().toISOString(),
  base: baseCurrency(),
  rates: []
});

const unavailableSystem = (reason: 'timeout' | 'error'): SystemSection => {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  return {
    status: 'error',
    message: failureMessage('System metrics', reason),
    updatedAt: new Date().toISOString(),
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    uptimeSeconds: os.uptime(),
    loadAverage: os.loadavg(),
    cpuCount: os.cpus().length,
    cpuModel: os.cpus()[0]?.model ?? 'Unknown CPU',
    memory: {
      total: totalMemory,
      free: freeMemory,
      used: totalMemory - freeMemory,
      usedPercent: totalMemory > 0 ? Math.round(((totalMemory - freeMemory) / totalMemory) * 100) : 0
    },
    nodeVersion: process.version
  };
};

const unavailableCoolify = (reason: 'timeout' | 'error'): CoolifySection => ({
  status: 'error',
  message: failureMessage('Coolify applications', reason),
  updatedAt: new Date().toISOString(),
  apps: []
});

const unavailableFastmail = (reason: 'timeout' | 'error'): FastmailSection => ({
  calendar: {
    status: 'error',
    message: failureMessage('Calendar', reason),
    updatedAt: new Date().toISOString(),
    events: []
  }
});

const unavailableWanikani = (reason: 'timeout' | 'error'): WanikaniSection => ({
  status: 'error',
  message: failureMessage('WaniKani summary', reason),
  updatedAt: new Date().toISOString(),
  reviewsAvailable: 0,
  lessonsAvailable: 0,
  upcomingReviews: []
});

type SectionPayloads = Omit<DashboardPayload, 'generatedAt'>;
export type SectionName = keyof SectionPayloads;

type SectionDefinition<T> = {
  label: string;
  load: (timeZone?: string) => Promise<T>;
  fallback: (reason: 'timeout' | 'error') => T;
  timeoutMs: number;
};

const sections: { [K in SectionName]: SectionDefinition<SectionPayloads[K]> } = {
  currency: { label: 'Currency', load: getCurrency, fallback: unavailableCurrency, timeoutMs: 8_000 },
  system: { label: 'System', load: getSystem, fallback: unavailableSystem, timeoutMs: 8_000 },
  coolify: { label: 'Coolify', load: getCoolify, fallback: unavailableCoolify, timeoutMs: 8_000 },
  // CalDAV REPORTs can be slow; the request itself times out after 12s.
  fastmail: { label: 'Fastmail', load: getFastmail, fallback: unavailableFastmail, timeoutMs: 15_000 },
  wanikani: { label: 'WaniKani', load: getWanikani, fallback: unavailableWanikani, timeoutMs: 8_000 }
};

export const sectionNames = Object.keys(sections) as SectionName[];

const isSectionName = (value: string): value is SectionName => Object.hasOwn(sections, value);

const loadSection = <K extends SectionName>(name: K, timeZone?: string): Promise<SectionPayloads[K]> => {
  const definition = sections[name] as SectionDefinition<SectionPayloads[K]>;
  return sectionTimeout(definition.label, () => definition.load(timeZone), definition.fallback, definition.timeoutMs);
};

export const getDashboard = async (timeZone?: string): Promise<DashboardPayload> => {
  const [currency, system, coolify, fastmail, wanikani] = await Promise.all([
    loadSection('currency', timeZone),
    loadSection('system', timeZone),
    loadSection('coolify', timeZone),
    loadSection('fastmail', timeZone),
    loadSection('wanikani', timeZone)
  ]);

  return {
    generatedAt: new Date().toISOString(),
    currency,
    system,
    coolify,
    fastmail,
    wanikani
  };
};

export const getDashboardSection = async (section: string, timeZone?: string): Promise<unknown> =>
  isSectionName(section) ? loadSection(section, timeZone) : undefined;
