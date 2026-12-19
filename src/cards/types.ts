import type { CardId, CardPayloads, DataCardId } from '@/types/cards';

/** Props of a server card's component: its payload, or `null` while it loads. */
export type CardProps<K extends DataCardId> = {
  data: CardPayloads[K] | null;
};

/** A card fed by `GET /api/dashboard/<id>`. */
export type ServerCardComponent<K extends DataCardId> = {
  source: 'server';
  /** Fallback title for the settings list; the server's title is used once `/api/cards` has loaded. */
  title: string;
  Component: (props: CardProps<K>) => React.JSX.Element;
};

/** A card rendered entirely in the browser. */
export type ClientCardComponent = {
  source: 'client';
  title: string;
  Component: () => React.JSX.Element;
};

export type CardComponent<K extends CardId> = K extends DataCardId ? ServerCardComponent<K> : ClientCardComponent;

/** Every card's component, by id. The mapped type makes a missing card a compile error. */
export type CardComponentRegistry = { [K in CardId]: CardComponent<K> };
