import { useMemo } from 'react';
import { Activity, RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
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
    <main className="mx-auto min-h-screen max-w-[1440px] px-3 sm:px-6 lg:px-8">
      <div className="relative z-20 flex items-center gap-2 border-b py-4">
        <h1 className="mr-auto flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <Activity className="size-7 text-primary" aria-hidden="true" /> Start
        </h1>
        <div className="mr-2 hidden font-mono text-xs text-muted-foreground sm:block">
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
          className="bg-card text-xs"
        >
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
          Refresh
        </Button>
        <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
      </div>

      <div className="flex flex-col gap-3 py-4">
        {shownError ? (
          <header>
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">{shownError}</p>
          </header>
        ) : null}

        <div className="grid grid-cols-1 gap-3 min-[730px]:grid-cols-2 min-[1100px]:grid-cols-3">
          {shown.map((id) => (
            <div key={id} className="contents" data-card={id}>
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
