import { CoolifyPanel } from '@/components/dashboard/coolify-panel';
import { CurrencyPanel } from '@/components/dashboard/currency-panel';
import { DateTimePanel } from '@/components/dashboard/date-time-panel';
import { NextEventsPanel } from '@/components/dashboard/next-events-panel';
import { SystemPanel } from '@/components/dashboard/system-panel';
import { WanikaniPanel } from '@/components/dashboard/wanikani-panel';
import { cardIds, defaultClocks, type CardId, type CardOptions, type CardPayloads, type ClientCardId, type DataCardId } from '@/types/cards';

import type { CardComponentRegistry } from './types';

/**
 * The browser half of the card model: one component per card id, matching `server/cards/index.ts`.
 * To add a card, see AGENTS.md ("Adding a card"); #28 (ai-dashboard usage) adds its panel here.
 */
export const cardComponents: CardComponentRegistry = {
  time: { source: 'client', title: 'Time', defaultOptions: { clocks: defaultClocks }, Component: DateTimePanel },
  calendar: { source: 'server', title: 'Calendar', Component: NextEventsPanel },
  currency: { source: 'server', title: 'Currency', Component: CurrencyPanel },
  wanikani: { source: 'server', title: 'WaniKani', Component: WanikaniPanel },
  server: { source: 'server', title: 'Server', Component: SystemPanel },
  coolify: { source: 'server', title: 'Coolify', Component: CoolifyPanel }
};

/** Ids of the cards whose data comes from the server. */
export const dataCardIds: DataCardId[] = cardIds.filter((id): id is DataCardId => cardComponents[id].source === 'server');

export const isDataCard = (id: CardId): id is DataCardId => cardComponents[id].source === 'server';

/**
 * Renders one card: a server card with its payload (or `null` while it loads), a browser card with
 * its options (`options`, already resolved over the defaults; ignored for server cards).
 */
export const CardView = ({
  id,
  data,
  options
}: {
  id: CardId;
  data: Partial<CardPayloads>;
  options?: CardOptions[ClientCardId];
}): React.JSX.Element => {
  if (!isDataCard(id)) {
    const { Component, defaultOptions } = cardComponents[id];
    return <Component options={options ?? defaultOptions} />;
  }

  // Each entry's component takes the payload of its own id; the registry type guarantees the pairing.
  const { Component } = cardComponents[id] as { Component: (props: { data: unknown }) => React.JSX.Element };
  return <Component data={data[id] ?? null} />;
};
