import type { CardId, CardOptions, CardPayloads, ClientCardId, DataCardId } from '../../src/types/cards';
import type { SectionMeta } from '../../src/types/dashboard';

import type { CardEnv } from '../services/shared';
import type { CachePolicy } from './cache';

export type { CardEnv } from '../services/shared';
export type { CachePolicy } from './cache';

/** What a card's `fetch` gets for one request. */
export type CardContext<TOptions> = {
  env: CardEnv;
  /** The card's options, already validated (`options.parse`). */
  options: TOptions;
  /** The browser's IANA time zone from the `X-Time-Zone` header, in canonical form; `undefined` when missing or invalid. */
  timeZone: string | undefined;
  /** Aborted when the card's `timeoutMs` runs out. */
  signal: AbortSignal;
};

// Functions are declared as methods so that every typed card is assignable to the untyped
// `RegistryCard` the registry runs on (method parameters are checked bivariantly).

/** How a card's options are filled in and validated. */
export type CardOptionsSpec<TOptions> = {
  /** Defaults, which may come from env (for example `CURRENCY_BASE`). Never put secrets in options. */
  defaults(env: CardEnv): TOptions;
  /** Turns stored or imported JSON into valid options; invalid fields fall back to `defaults`. */
  parse(raw: unknown, defaults: TOptions): TOptions;
};

type CardBase<K extends CardId> = {
  id: K;
  /** Shown in the settings list. */
  title: string;
  /** One line for the settings list. */
  description: string;
  /** True when the env has what the card needs. Only reads env; must not do I/O. */
  isConfigured(env: CardEnv): boolean;
  options: CardOptionsSpec<CardOptions[K]>;
};

/** A card whose data comes from the server through `GET /api/dashboard/<id>`. */
export type ServerCardDefinition<K extends DataCardId> = CardBase<K> & {
  source: 'server';
  /**
   * Loads the card's payload. Throw on failure (a `ServiceError` for a message that is safe to
   * show); the registry turns errors and timeouts into `fallback` and never caches them.
   */
  fetch(context: CardContext<CardOptions[K]>): Promise<CardPayloads[K]>;
  /** The payload shown when `fetch` fails or times out; `meta` carries the error status and message. */
  fallback(meta: SectionMeta, context: Omit<CardContext<CardOptions[K]>, 'signal'>): CardPayloads[K];
  /** Message for unexpected (non-`ServiceError`) failures. */
  errorMessage: string;
  /** Upper bound for `fetch`, including every upstream request it makes. A function when it depends on env. */
  timeoutMs: number | ((env: CardEnv) => number);
  /** `false` to load on every request (live metrics). */
  cache: CachePolicy | false;
  /** Set when the payload depends on the browser's time zone, so each zone gets its own cache entry. */
  varyByTimeZone?: boolean;
};

/** A card rendered entirely in the browser (it is listed in `/api/cards` but has no data endpoint). */
export type ClientCardDefinition<K extends ClientCardId> = CardBase<K> & {
  source: 'client';
};

export type CardDefinition<K extends CardId> = K extends DataCardId
  ? ServerCardDefinition<K>
  : K extends ClientCardId
    ? ClientCardDefinition<K>
    : never;

/** Every card, by id. The mapped type makes a missing card a compile error. */
export type CardRegistry = { [K in CardId]: CardDefinition<K> };
