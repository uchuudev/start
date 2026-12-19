import type { CardInfo, CardsResponse, DashboardPayload } from '../src/types/cards';

import { buildId } from './build-id';
import { cards } from './cards';
import type { CardLoadResult, Registry } from './cards/registry';
import type { CardEnv } from './services/shared';

/**
 * The HTTP-independent API. Everything is driven by the card registry (`server/cards`);
 * `env` defaults to `process.env` and is a parameter for tests.
 */

/** `GET /api/cards`: every card with its title and whether it is configured. No env values. */
export const listCards = (env: CardEnv = process.env, registry: Registry<CardInfo['id']> = cards): CardsResponse => ({
  buildId,
  cards: registry.list(env)
});

/** `GET /api/dashboard`: every configured server card. */
export const getDashboard = async (
  timeZone?: string,
  env: CardEnv = process.env,
  registry: Registry<CardInfo['id']> = cards
): Promise<DashboardPayload> => ({
  buildId,
  generatedAt: new Date().toISOString(),
  // The registry only returns payloads typed by each card's definition.
  cards: (await registry.loadAll({ env, timeZone })) as DashboardPayload['cards']
});

/** `GET /api/dashboard/<id>`: one card's payload, or why there is none. */
export const getDashboardCard = (
  id: string,
  timeZone?: string,
  env: CardEnv = process.env,
  registry: Registry<CardInfo['id']> = cards
): Promise<CardLoadResult> => registry.load(id, { env, timeZone });
