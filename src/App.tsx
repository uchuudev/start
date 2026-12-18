import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';

import { CoolifyPanel } from '@/components/dashboard/coolify-panel';
import { CurrencyPanel } from '@/components/dashboard/currency-panel';
import { DateTimePanel } from '@/components/dashboard/date-time-panel';
import { NextEventsPanel } from '@/components/dashboard/next-events-panel';
import { SystemPanel } from '@/components/dashboard/system-panel';
import { WanikaniPanel } from '@/components/dashboard/wanikani-panel';
import { SettingsPanel } from '@/components/settings-panel';
import { Button } from '@/components/ui/button';
import { useDashboard, type SectionKey } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { formatDateTime } from '@/lib/format';
import { cardIds, type CardId } from '@/lib/settings';
import type { SectionStatus } from '@/types/dashboard';

const cardSection: Record<CardId, SectionKey | null> = {
  time: null,
  calendar: 'fastmail',
  currency: 'currency',
  wanikani: 'wanikani',
  server: 'system',
  coolify: 'coolify'
};

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useSettings();
  const enabledCards = cardIds.filter((id) => !settings.hiddenCards.includes(id));
  const enabledSections = enabledCards.map((id) => cardSection[id]).filter((section): section is SectionKey => section !== null);
  const { data, error, loading, refresh } = useDashboard(enabledSections);

  const statusOf: Record<CardId, SectionStatus | undefined> = {
    time: 'ready',
    calendar: data.fastmail?.calendar.status,
    currency: data.currency?.status,
    wanikani: data.wanikani?.status,
    server: data.system?.status,
    coolify: data.coolify?.status
  };
  const unconfiguredKey = cardIds.filter((id) => statusOf[id] === 'missing-config').join(',');
  const unconfigured = useMemo(
    () => new Set<CardId>(unconfiguredKey ? (unconfiguredKey.split(',') as CardId[]) : []),
    [unconfiguredKey]
  );
  const visible = (id: CardId): boolean => enabledCards.includes(id) && !(settings.hideUnconfigured && unconfigured.has(id));

  const cards: Record<CardId, React.JSX.Element> = {
    time: <DateTimePanel clocks={settings.clocks} />,
    calendar: <NextEventsPanel fastmail={data.fastmail ?? null} />,
    currency: <CurrencyPanel currency={data.currency ?? null} />,
    wanikani: <WanikaniPanel wanikani={data.wanikani ?? null} />,
    server: <SystemPanel system={data.system ?? null} />,
    coolify: <CoolifyPanel coolify={data.coolify ?? null} />
  };
  const shown = cardIds.filter(visible);

  return (
    <main className="dashboard-grid min-h-screen">
      <div className="fixed right-4 top-4 z-20 flex flex-wrap items-center justify-end gap-2 sm:right-6">
        <div className="hidden rounded-md border bg-card/95 px-3 py-2 font-mono text-xs text-muted-foreground panel-shadow sm:block">
          {data.generatedAt ? `Updated ${formatDateTime(data.generatedAt)}` : 'Waiting for data'}
        </div>
        <Button type="button" variant="outline" onClick={() => void refresh()} disabled={loading} className="bg-card/95 panel-shadow">
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
          Refresh
        </Button>
        <SettingsPanel settings={settings} onChange={setSettings} unconfigured={unconfigured} />
      </div>

      <div className="flex w-full flex-col gap-5 px-4 py-5 pt-20 sm:px-6 lg:px-8">
        {error ? (
          <header>
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{error}</p>
          </header>
        ) : null}

        <div className="dashboard-masonry">
          {shown.map((id) => (
            <div key={id} className="contents" data-card={id}>
              {cards[id]}
            </div>
          ))}
        </div>

        {!shown.length ? (
          <p className="text-center text-sm text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
        ) : null}
      </div>
    </main>
  );
}
