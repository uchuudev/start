import type { CalendarSection, CoolifySection, CurrencySection, SystemSection, WanikaniSection } from './dashboard';

/**
 * Every card, in default display order. The server registry (`server/cards/index.ts`) and the
 * client registry (`src/cards/registry.tsx`) are both typed as `{ [K in CardId]: ... }`, so adding
 * an id here makes the compiler point at the two places that still need an entry.
 */
export const cardIds = ['time', 'calendar', 'currency', 'wanikani', 'server', 'coolify'] as const;
export type CardId = (typeof cardIds)[number];

export const isCardId = (value: unknown): value is CardId => typeof value === 'string' && (cardIds as readonly string[]).includes(value);

/**
 * Payloads of the cards whose data comes from the server (`GET /api/dashboard/<id>`).
 * Cards missing here (such as `time`) render purely in the browser.
 */
export type CardPayloads = {
  calendar: CalendarSection;
  currency: CurrencySection;
  wanikani: WanikaniSection;
  server: SystemSection;
  coolify: CoolifySection;
};
export type DataCardId = keyof CardPayloads;
export type ClientCardId = Exclude<CardId, DataCardId>;

/** No per-card options. */
export type NoOptions = Record<string, never>;

/**
 * Per-card options. Today every card runs on its defaults (from env where the card had env
 * settings before); #33 stores user-chosen values in the server-side settings and passes them in.
 * Options never contain secrets: they are safe to export and share.
 */
export type CardOptions = {
  // #33: clocks (label + IANA time zone) move here.
  time: NoOptions;
  calendar: {
    /** How many days ahead to look for events. */
    lookAheadDays: number;
    /** How many events to show. */
    limit: number;
  };
  currency: {
    /** ISO 4217 code, e.g. "GBP". */
    base: string;
    /** ISO 4217 codes shown against the base. */
    symbols: string[];
  };
  wanikani: NoOptions;
  server: NoOptions;
  coolify: {
    /** Application or service names to leave out (case-insensitive). */
    hidden: string[];
  };
};

/** One entry of `GET /api/cards`. Never contains env values, URLs or secrets. */
export type CardInfo = {
  id: CardId;
  title: string;
  description: string;
  /** `server`: data from `/api/dashboard/<id>`; `client`: rendered in the browser only. */
  source: 'server' | 'client';
  /** False when the env variables the card needs are not set; such cards are left out of `/api/dashboard`. */
  configured: boolean;
};

export type CardsResponse = {
  /** Changes on every deploy; the browser reloads once when it sees a new one (`src/lib/build-id.ts`). */
  buildId: string;
  cards: CardInfo[];
};

/** `GET /api/dashboard`: every configured server card, keyed by id. */
export type DashboardPayload = {
  buildId: string;
  generatedAt: string;
  cards: Partial<CardPayloads>;
};
