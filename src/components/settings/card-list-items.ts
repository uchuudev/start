import { cardComponents } from '@/cards/registry';
import { optionFieldEntries, orderedCards, type SettingsDocument } from '@/settings';
import { cardIds, type CardId, type CardInfo } from '@/types/cards';

import type { CardListItem, SettingsCardInfo } from './types';

/**
 * What the settings panel shows for each card: the server's catalog (`/api/cards`) when it has
 * loaded, else the client registry (titles, everything configured, client defaults only).
 */
export const settingsCardInfos = (catalog: readonly CardInfo[] | null): SettingsCardInfo[] =>
  cardIds.map((id) => {
    const info = catalog?.find((card) => card.id === id);
    const component = cardComponents[id];
    return {
      id,
      title: info?.title ?? component.title,
      description: info?.description ?? '',
      configured: info?.configured ?? true,
      defaultOptions: info?.defaultOptions ?? ('defaultOptions' in component ? component.defaultOptions : null)
    };
  });

/** The rows of the card list, in the saved order. */
export const cardListItems = (settings: SettingsDocument, cards: readonly SettingsCardInfo[]): CardListItem[] => {
  const byId = new Map<CardId, SettingsCardInfo>(cards.map((card) => [card.id, card]));
  return orderedCards(settings).flatMap((entry) => {
    const info = byId.get(entry.id);
    return info
      ? [{ ...info, visible: entry.visible, storedOptions: entry.options ?? {}, hasOptions: optionFieldEntries(entry.id).length > 0 }]
      : [];
  });
};
