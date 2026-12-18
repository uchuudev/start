import type { CardPayloads, DataCardId } from '../../../src/types/cards';

import { cardDefinitions } from '..';
import { createRegistry } from '../registry';
import type { CardEnv } from '../types';

/**
 * Loads one real card through a fresh registry (so a fresh cache), the way `/api/dashboard/<id>`
 * does. Throws when the card is not served (for example not configured).
 */
export const loadCard = async <K extends DataCardId>(
  id: K,
  { env = process.env, timeZone, options }: { env?: CardEnv; timeZone?: string; options?: unknown } = {}
): Promise<CardPayloads[K]> => {
  const result = await createRegistry([cardDefinitions[id]]).load(id, {
    env,
    timeZone,
    options: options === undefined ? undefined : { [id]: options }
  });
  if (result.status !== 'ok') {
    throw new Error(`card ${id}: ${result.status}`);
  }
  return result.payload as CardPayloads[K];
};
