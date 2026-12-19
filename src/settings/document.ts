import { cardIds, isCardId, type CardId, type CardOptions } from '../types/cards';
import type { CardSetting, SettingsDocument } from './schema';

/**
 * Pure operations on a (valid) settings document. They never mutate their input. Card ids this
 * build does not know stay in the document untouched, so saving never loses them, but they are
 * not shown or reordered.
 */

/** Adds every card the document does not list yet (a card added since it was saved), visible, at the end. */
export const normalizeSettings = (settings: SettingsDocument): SettingsDocument => {
  const listed = new Set(settings.cards.map((card) => card.id));
  const missing = cardIds.filter((id) => !listed.has(id)).map((id): CardSetting => ({ id, visible: true }));
  return missing.length ? { ...settings, cards: [...settings.cards, ...missing] } : settings;
};

/** Known cards in display order, with their entries. */
export const orderedCards = (settings: SettingsDocument): Array<CardSetting & { id: CardId }> =>
  normalizeSettings(settings).cards.filter((card): card is CardSetting & { id: CardId } => isCardId(card.id));

/** Ids of the cards to render, in order: visible ones that are available (for example configured). */
export const visibleCardIds = (settings: SettingsDocument, isAvailable: (id: CardId) => boolean = () => true): CardId[] =>
  orderedCards(settings)
    .filter((card) => card.visible && isAvailable(card.id))
    .map((card) => card.id);

export const isCardVisible = (settings: SettingsDocument, id: CardId): boolean =>
  orderedCards(settings).find((card) => card.id === id)?.visible ?? true;

/**
 * Puts the known cards in the given order. Ids left out of `order` keep their relative order after
 * the ones given; unknown entries go to the end.
 */
export const reorderCards = (settings: SettingsDocument, order: readonly CardId[]): SettingsDocument => {
  const cards = normalizeSettings(settings).cards;
  const byId = new Map(cards.map((card) => [card.id, card]));
  const wanted = [...new Set(order)].filter((id) => byId.has(id));
  const rest = cards.filter((card) => isCardId(card.id) && !wanted.includes(card.id));
  const unknown = cards.filter((card) => !isCardId(card.id));
  return {
    ...settings,
    cards: [...wanted.map((id) => byId.get(id) as CardSetting), ...rest, ...unknown]
  };
};

/** Moves one card to `toIndex` within the known cards (the index a sortable list reports). */
export const moveCard = (settings: SettingsDocument, id: CardId, toIndex: number): SettingsDocument => {
  const order = orderedCards(settings).map((card) => card.id);
  const from = order.indexOf(id);
  if (from === -1) {
    return settings;
  }
  order.splice(from, 1);
  order.splice(Math.max(0, Math.min(toIndex, order.length)), 0, id);
  return reorderCards(settings, order);
};

const updateCard = (settings: SettingsDocument, id: CardId, update: (card: CardSetting) => CardSetting): SettingsDocument => ({
  ...settings,
  cards: normalizeSettings(settings).cards.map((card) => (card.id === id ? update(card) : card))
});

export const setCardVisible = (settings: SettingsDocument, id: CardId, visible: boolean): SettingsDocument =>
  updateCard(settings, id, (card) => ({ ...card, visible }));

/** Stores options for one card; `undefined` (or `{}`) goes back to the defaults. */
export const setCardOptions = <K extends CardId>(
  settings: SettingsDocument,
  id: K,
  options: Partial<CardOptions[K]> | undefined
): SettingsDocument =>
  updateCard(settings, id, (card) => {
    const { options: _previous, ...rest } = card;
    return options && Object.keys(options).length ? { ...rest, options: { ...options } } : rest;
  });

/** The options stored for one card (only the fields the user chose). */
export const storedCardOptions = <K extends CardId>(settings: SettingsDocument, id: K): Partial<CardOptions[K]> =>
  (settings.cards.find((card) => card.id === id)?.options ?? {}) as Partial<CardOptions[K]>;

/** A card's effective options: stored fields over the defaults. */
export const resolveCardOptions = <K extends CardId>(settings: SettingsDocument, id: K, defaults: CardOptions[K]): CardOptions[K] => ({
  ...defaults,
  ...storedCardOptions(settings, id)
});

/** Stored options of every known card that has some, by id (what the server registry takes). */
export const cardOptionsById = (settings: SettingsDocument): Record<string, Record<string, unknown>> => {
  const result: Record<string, Record<string, unknown>> = {};
  for (const card of settings.cards) {
    if (isCardId(card.id) && card.options) {
      result[card.id] = card.options;
    }
  }
  return result;
};

/**
 * Same order, visibility and options (ignores key order inside objects). Iterative, so a deeply
 * nested document cannot overflow the stack.
 */
export const settingsEqual = (a: SettingsDocument, b: SettingsDocument): boolean => jsonEqual(a, b);

/** Deep equality of JSON values without recursion. */
export const jsonEqual = (a: unknown, b: unknown): boolean => {
  const stack: Array<[unknown, unknown]> = [[a, b]];
  while (stack.length) {
    const [left, right] = stack.pop() as [unknown, unknown];
    if (Object.is(left, right)) {
      continue;
    }
    if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
      return false;
    }
    if (Array.isArray(left) !== Array.isArray(right)) {
      return false;
    }
    const leftKeys = Object.keys(left);
    const rightRecord = right as Record<string, unknown>;
    if (leftKeys.length !== Object.keys(right).length) {
      return false;
    }
    for (const key of leftKeys) {
      if (!Object.hasOwn(right, key)) {
        return false;
      }
      stack.push([(left as Record<string, unknown>)[key], rightRecord[key]]);
    }
  }
  return true;
};
