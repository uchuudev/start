import type { CardInfo, CardsResponse, DashboardPayload } from '../src/types/cards';

import { cardOptionsById, defaultSettings, type SettingsDocument } from '../src/settings';
import { buildId } from './build-id';
import { cards } from './cards';
import type { CardLoadResult, CardRequest, Registry } from './cards/registry';
import type { CardEnv } from './services/shared';

/**
 * The HTTP-independent API. Everything is driven by the card registry (`server/cards`);
 * `env` defaults to `process.env` and is a parameter for tests. `settings` (from the settings
 * store) supplies per-card options and, for `/api/dashboard`, which cards are hidden.
 */

const requestFor = (env: CardEnv, timeZone: string | undefined, settings: SettingsDocument): CardRequest => ({
  env,
  timeZone,
  options: cardOptionsById(settings),
  skip: new Set(settings.cards.filter((card) => !card.visible).map((card) => card.id))
});

/** `GET /api/cards`: every card with its title, default options and whether it is configured. No env secrets. */
export const listCards = (env: CardEnv = process.env, registry: Registry<CardInfo['id']> = cards): CardsResponse => ({
  buildId,
  // Each card's `options.defaults` returns its own `CardOptions` type.
  cards: registry.list(env) as CardInfo[]
});

/** `GET /api/dashboard`: every configured server card that the settings do not hide. */
export const getDashboard = async (
  timeZone?: string,
  env: CardEnv = process.env,
  registry: Registry<CardInfo['id']> = cards,
  settings: SettingsDocument = defaultSettings()
): Promise<DashboardPayload> => ({
  buildId,
  generatedAt: new Date().toISOString(),
  // The registry only returns payloads typed by each card's definition.
  cards: (await registry.loadAll(requestFor(env, timeZone, settings))) as DashboardPayload['cards']
});

/** `GET /api/dashboard/<id>`: one card's payload with its options from the settings, or why there is none. */
export const getDashboardCard = (
  id: string,
  timeZone?: string,
  env: CardEnv = process.env,
  registry: Registry<CardInfo['id']> = cards,
  settings: SettingsDocument = defaultSettings()
): Promise<CardLoadResult> => registry.load(id, requestFor(env, timeZone, settings));
