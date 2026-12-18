import { cardIds, type CardId } from '../../src/types/cards';

import { calendarCard } from './calendar';
import { coolifyCard } from './coolify';
import { currencyCard } from './currency';
import { createRegistry, type Registry } from './registry';
import { serverCard } from './server';
import { timeCard } from './time';
import type { CardRegistry } from './types';
import { wanikaniCard } from './wanikani';

/**
 * Every card the server knows, by id. To add a card (see AGENTS.md, "Adding a card"):
 * add its id to `cardIds` (and its payload to `CardPayloads`, options to `CardOptions`) in
 * `src/types/cards.ts`, write `server/cards/<id>.ts`, register it here, and add its component to
 * `src/cards/registry.tsx`. The compiler flags whichever of these is missing.
 *
 * #28 (ai-dashboard usage card) plugs in here as `aiUsageCard`, reading its URL and token from env.
 * A later "custom card" (title + endpoint from settings) would be one more server card whose
 * `fetch` reads the endpoint from its options; this registry does not load code at runtime.
 */
export const cardDefinitions: CardRegistry = {
  time: timeCard,
  calendar: calendarCard,
  currency: currencyCard,
  wanikani: wanikaniCard,
  server: serverCard,
  coolify: coolifyCard
};

export const cards: Registry<CardId> = createRegistry(cardIds.map((id) => cardDefinitions[id]));
