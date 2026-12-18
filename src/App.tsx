import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { Greeting } from '@/components/dashboard/greeting';
import { settingsCardInfos } from '@/components/settings/card-list-items';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { Button } from '@/components/ui/button';
import { useCardCatalog, useDashboard } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';
import { cardOptionsById, resolveCardOptions, visibleCardIds } from '@/settings';
import type { CardId, CardOptions, ClientCardId, DataCardId } from '@/types/cards';

export default function App(): React.JSX.Element {
  const [theme, setTheme] = useTheme();
  const settings = useSettings();
  const catalog = useCardCatalog();

  // Cards the server reports as unconfigured are hidden and marked in the settings. Until
  // `/api/cards` answers (or if it fails) every card counts as configured.
  const unconfigured = useMemo(
    () => new Set<CardId>((catalog.cards ?? []).filter((card) => !card.configured).map((card) => card.id)),
    [catalog.cards]
  );
  const cards = useMemo(() => settingsCardInfos(catalog.cards), [catalog.cards]);

  // Render nothing until the saved order is known, so cards do not jump; defaults if loading failed.
  const settingsKnown = settings.status !== 'loading';
  const shown = settingsKnown ? visibleCardIds(settings.settings, (id) => !unconfigured.has(id)) : [];
  // Wait for the catalog so unconfigured cards are never requested; fall back to all if it failed.
  const fetched: DataCardId[] = catalog.cards || catalog.error ? shown.filter(isDataCard) : [];
  // Options of server cards as the server has stored them: when they change, the cards reload with
  // them (keyed on the confirmed settings, so the reload never races the save).
  const optionsKey = JSON.stringify(cardOptionsById(settings.saved));
  const { data, error, loading, refresh } = useDashboard(fetched, optionsKey);
  const shownError = [catalog.error, error].filter(Boolean).join('; ');

  // Browser cards get their options here (server cards get theirs on the server).
  const clientOptions = (id: CardId): CardOptions[ClientCardId] | undefined => {
    if (isDataCard(id)) {
      return undefined;
    }
    const defaults = (cards.find((card) => card.id === id)?.defaultOptions ?? cardComponents[id].defaultOptions) as CardOptions[typeof id];
    return resolveCardOptions(settings.settings, id, defaults);
  };

  return (
    <main className="mx-auto min-h-screen max-w-[1320px] px-4 pb-10 sm:px-7 lg:px-10">
      <header className="relative z-20 flex items-center justify-between gap-1 py-6 sm:py-9">
        <Greeting />
        <div className="flex items-center gap-2">
          <div className="mr-2 hidden text-xs font-medium text-muted-foreground lg:block">
            {data.generatedAt ? `Updated ${formatDateTime(data.generatedAt)}` : 'Waiting for data'}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (catalog.error) {
                void catalog.reload();
              }
              void settings.reload();
              void refresh();
            }}
            disabled={loading}
            aria-label="Refresh"
            className="size-10 rounded-full border-transparent bg-card px-0 panel-shadow sm:w-auto sm:px-4"
          >
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
        </div>
      </header>

      <div className="flex flex-col gap-5">
        {shownError ? (
          <header>
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{shownError}</p>
          </header>
        ) : null}

        <div className="grid items-start gap-5 md:grid-cols-2 min-[1120px]:grid-cols-3">
          {shown.map((id) => (
            <div key={id} className="min-w-0" data-card={id}>
              <CardView id={id} data={data} options={clientOptions(id)} />
            </div>
          ))}
        </div>

        {settingsKnown && !shown.length ? (
          <p className="text-center text-sm text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
        ) : null}
      </div>
    </main>
  );
}
