import type { CardId, CardOptions } from '@/types/cards';

/** What the settings panel knows about a card (from `/api/cards`, or the client registry until it loads). */
export type SettingsCardInfo = {
  id: CardId;
  title: string;
  description: string;
  /** False when the server lacks the card's env variables. */
  configured: boolean;
  /** The card's options without settings; `null` until `/api/cards` has loaded (server cards). */
  defaultOptions: CardOptions[CardId] | null;
};

/** One row of the card list: the card plus its state in the settings. */
export type CardListItem = SettingsCardInfo & {
  visible: boolean;
  /** The options the settings store for it (only the fields chosen). */
  storedOptions: Record<string, unknown>;
  /** True when the card has options to edit. */
  hasOptions: boolean;
};
