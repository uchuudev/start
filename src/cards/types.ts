import type { CardId, CardOptions, CardPayloads, ClientCardId, DataCardId } from '@/types/cards';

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

/** Props of a browser-only card's component: its options (settings over defaults). */
export type ClientCardProps<K extends ClientCardId> = {
  options: CardOptions[K];
};

/** A card rendered entirely in the browser. Server cards get their options on the server instead. */
export type ClientCardComponent<K extends ClientCardId> = {
  source: 'client';
  title: string;
  /** Used until `/api/cards` (which has the server's defaults) has loaded. */
  defaultOptions: CardOptions[K];
  Component: (props: ClientCardProps<K>) => React.JSX.Element;
};

export type CardComponent<K extends CardId> = K extends DataCardId
  ? ServerCardComponent<K>
  : K extends ClientCardId
    ? ClientCardComponent<K>
    : never;

/** Every card's component, by id. The mapped type makes a missing card a compile error. */
export type CardComponentRegistry = { [K in CardId]: CardComponent<K> };
