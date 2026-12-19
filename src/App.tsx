import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { SettingsPanel } from '@/components/settings-panel';
import { Button } from '@/components/ui/button';
import { useCardCatalog, useDashboard } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { formatDateTime } from '@/lib/format';
import { cardIds, type CardId, type DataCardId } from '@/types/cards';

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useSettings();
  const catalog = useCardCatalog();

  // Cards the server reports as unconfigured are hidden and marked in the settings. Until
  // `/api/cards` answers (or if it fails) every card counts as configured, as before.
  const unconfigured = useMemo(
    () => new Set<CardId>((catalog.cards ?? []).filter((card) => !card.configured).map((card) => card.id)),
    [catalog.cards]
  );
  const titles = useMemo(() => {
    const result = Object.fromEntries(cardIds.map((id) => [id, cardComponents[id].title])) as Record<CardId, string>;
    for (const card of catalog.cards ?? []) {
      result[card.id] = card.title;
    }
    return result;
  }, [catalog.cards]);

  const shown = cardIds.filter((id) => !settings.hiddenCards.includes(id) && !unconfigured.has(id));
  // Wait for the catalog so unconfigured cards are never requested; fall back to all if it failed.
  const fetched: DataCardId[] = catalog.cards || catalog.error ? shown.filter(isDataCard) : [];
  const { data, error, loading, refresh } = useDashboard(fetched);
  const shownError = [catalog.error, error].filter(Boolean).join('; ');

  return (
    <main className="dashboard-grid min-h-screen">
      <div className="fixed right-4 top-4 z-20 flex flex-wrap items-center justify-end gap-2 sm:right-6">
        <div className="hidden rounded-md border bg-card/95 px-3 py-2 font-mono text-xs text-muted-foreground panel-shadow sm:block">
          {data.generatedAt ? `Updated ${formatDateTime(data.generatedAt)}` : 'Waiting for data'}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (catalog.error) {
              void catalog.reload();
            }
            void refresh();
          }}
          disabled={loading}
          className="bg-card/95 panel-shadow"
        >
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
          Refresh
        </Button>
        <SettingsPanel settings={settings} onChange={setSettings} unconfigured={unconfigured} titles={titles} />
      </div>

      <div className="flex w-full flex-col gap-5 px-4 py-5 pt-20 sm:px-6 lg:px-8">
        {shownError ? (
          <header>
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{shownError}</p>
          </header>
        ) : null}

        <div className="dashboard-masonry">
          {shown.map((id) => (
            <div key={id} className="contents" data-card={id}>
              <CardView id={id} data={data} />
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
