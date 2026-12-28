import type { SectionMeta } from '../../src/types/dashboard';

import { canonicalTimeZone, errorMeta, TimeoutError, withTimeout } from '../services/shared';
import { createCardCache, type CachePolicy, type CardCache } from './cache';
import type { CardContext, CardEnv } from './types';

/**
 * The untyped shape the registry runs on. Every `CardDefinition` (see `./types`) fits it; tests
 * use it directly with made-up cards.
 */
export type RegistryCard = {
  id: string;
  title: string;
  description: string;
  source: 'server' | 'client';
  isConfigured(env: CardEnv): boolean;
  options: {
    defaults(env: CardEnv): unknown;
    parse(raw: unknown, defaults: unknown): unknown;
  };
  fetch?(context: CardContext<unknown>): Promise<unknown>;
  fallback?(meta: SectionMeta, context: Omit<CardContext<unknown>, 'signal'>): unknown;
  errorMessage?: string;
  timeoutMs?: number | ((env: CardEnv) => number);
  cache?: CachePolicy | false;
  varyByTimeZone?: boolean;
};

export type CardSummary<Id extends string = string> = {
  id: Id;
  title: string;
  description: string;
  source: 'server' | 'client';
  configured: boolean;
  /** The card's options without settings (`options.defaults(env)`). Options never hold secrets. */
  defaultOptions: unknown;
};

export type CardRequest = {
  env: CardEnv;
  timeZone?: string;
  /** Raw per-card options by card id (from the settings); validated by each card's `options.parse`. */
  options?: Readonly<Record<string, unknown>>;
  /** Cards to leave out of `loadAll` (hidden in the settings). `load` still serves them. */
  skip?: ReadonlySet<string>;
};

export type CardLoadResult =
  | { status: 'ok'; payload: unknown }
  | { status: 'not-found' | 'not-configured' | 'client-only' };

export type Registry<Id extends string = string> = {
  /** Every card in registry order, with whether it is configured. Safe to send to the browser. */
  list: (env: CardEnv) => Array<CardSummary<Id>>;
  /** One card's payload, or why there is none. Never rejects. */
  load: (id: string, request: CardRequest) => Promise<CardLoadResult>;
  /** Payloads of every configured server card, loaded in parallel. Never rejects. */
  loadAll: (request: CardRequest) => Promise<Partial<Record<Id, unknown>>>;
  clearCache: () => void;
};

const defaultTimeoutMs = 8_000;

const isErrorPayload = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && (value as { status?: unknown }).status === 'error';

/** Stable JSON (sorted object keys) so equal options share a cache entry. */
const stableJson = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
};

export const createRegistry = <C extends RegistryCard>(
  cards: readonly C[],
  { cache = createCardCache() }: { cache?: CardCache } = {}
): Registry<C['id']> => {
  const byId = new Map<string, C>();
  for (const card of cards) {
    if (byId.has(card.id)) {
      throw new Error(`Duplicate card id: ${card.id}`);
    }
    if (card.source === 'server' && (!card.fetch || !card.fallback)) {
      throw new Error(`Server card ${card.id} needs fetch and fallback`);
    }
    byId.set(card.id, card);
  }

  /** The card's options; a throwing `parse` falls back to the defaults (a throwing `defaults` throws). */
  const resolveOptions = (card: C, request: CardRequest): unknown => {
    const defaults = card.options.defaults(request.env);
    const raw = request.options && Object.hasOwn(request.options, card.id) ? request.options[card.id] : undefined;
    if (raw === undefined) {
      return defaults;
    }
    try {
      return card.options.parse(raw, defaults);
    } catch (error) {
      console.error(`${card.id} options.parse failed; using defaults`, error);
      return defaults;
    }
  };

  const loadServerCard = async (card: C, request: CardRequest): Promise<unknown> => {
    const fetchCard = card.fetch as NonNullable<RegistryCard['fetch']>;
    const fallback = card.fallback as NonNullable<RegistryCard['fallback']>;
    let timeoutMs = defaultTimeoutMs;
    // Options and the timeout are resolved inside the try: a broken card must give its fallback, never reject.
    const context: Omit<CardContext<unknown>, 'signal'> = {
      env: request.env,
      options: undefined,
      timeZone: canonicalTimeZone(request.timeZone)
    };
    const load = (): Promise<unknown> => withTimeout((signal) => fetchCard.call(card, { ...context, signal }), timeoutMs);

    try {
      timeoutMs = (typeof card.timeoutMs === 'function' ? card.timeoutMs(request.env) : card.timeoutMs) ?? defaultTimeoutMs;
      context.options = resolveOptions(card, request);
      if (!card.cache) {
        return await load();
      }

      const key = [card.id, stableJson(context.options), card.varyByTimeZone ? (context.timeZone ?? '') : ''].join('|');
      return await cache.get(key, card.cache, load, (value) => !isErrorPayload(value));
    } catch (error) {
      const meta: SectionMeta =
        error instanceof TimeoutError
          ? { status: 'error', message: `${card.title} timed out.`, updatedAt: new Date().toISOString() }
          : errorMeta(error, card.errorMessage ?? `${card.title} is unavailable.`);
      if (error instanceof TimeoutError) {
        console.error(`${card.id} timed out after ${timeoutMs}ms`);
      }

      try {
        return fallback.call(card, meta, context);
      } catch (fallbackError) {
        // A broken fallback must not take the response down; send the bare error status.
        console.error(`${card.id} fallback failed`, fallbackError);
        return meta;
      }
    }
  };

  const isConfigured = (card: C, env: CardEnv): boolean => {
    try {
      return card.isConfigured(env);
    } catch (error) {
      console.error(`${card.id} isConfigured failed`, error);
      return false;
    }
  };

  const load = async (id: string, request: CardRequest): Promise<CardLoadResult> => {
    const card = byId.get(id);
    if (!card) {
      return { status: 'not-found' };
    }
    if (card.source !== 'server') {
      return { status: 'client-only' };
    }
    if (!isConfigured(card, request.env)) {
      return { status: 'not-configured' };
    }

    return { status: 'ok', payload: await loadServerCard(card, request) };
  };

  return {
    list: (env) =>
      cards.map((card) => ({
        id: card.id,
        title: card.title,
        description: card.description,
        source: card.source,
        configured: isConfigured(card, env),
        defaultOptions: card.options.defaults(env)
      })),
    load,
    loadAll: async (request) => {
      const loaded = await Promise.all(
        cards
          .filter((card) => !request.skip?.has(card.id))
          .map(async (card) => [card.id, await load(card.id, request)] as const)
      );
      const payloads: Partial<Record<C['id'], unknown>> = {};
      for (const [id, result] of loaded) {
        if (result.status === 'ok') {
          payloads[id as C['id']] = result.payload;
        }
      }
      return payloads;
    },
    clearCache: () => cache.clear()
  };
};
