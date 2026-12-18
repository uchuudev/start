import { useMemo } from 'react';
import { CircleAlert, EyeOff, RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { Greeting } from '@/components/dashboard/greeting';
import { settingsCardInfos } from '@/components/settings/card-list-items';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { Button } from '@/components/ui/button';
import { useCardCatalog, useDashboard } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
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
    <main className="dashboard-sky min-h-screen">
      <div className="mx-auto flex w-full max-w-[120rem] flex-col gap-6 px-4 pb-10 pt-5 sm:gap-8 sm:px-6 sm:pt-8 lg:px-10">
        <header className="relative z-20 flex items-start justify-between gap-3">
          <Greeting />
          <div className="flex shrink-0 items-center gap-2">
            <p className="hidden items-center gap-2 rounded-full bg-card/80 px-3.5 py-2 text-xs font-bold text-muted-foreground panel-shadow lg:flex">
              <span className={cn('status-dot', data.generatedAt ? 'bg-mint text-mint' : 'bg-peach text-peach')} data-live={Boolean(data.generatedAt)} aria-hidden="true" />
              {data.generatedAt ? `Updated ${formatDateTime(data.generatedAt)}` : 'Waiting for data'}
            </p>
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
              className="w-10 px-0 panel-shadow sm:w-auto sm:px-4"
            >
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
          </div>
        </header>

        {shownError ? (
          <p className="flex items-start gap-2.5 rounded-3xl bg-rose-soft p-4 text-sm font-medium text-rose-ink" role="alert">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {shownError}
          </p>
        ) : null}

        <div className="dashboard-masonry">
          {shown.map((id) => (
            <div key={id} className="contents" data-card={id}>
              <CardView id={id} data={data} options={clientOptions(id)} />
            </div>
          ))}
        </div>

        {settingsKnown && !shown.length ? (
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 rounded-[1.75rem] bg-card/80 px-8 py-10 text-center panel-shadow">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-lavender-soft text-lavender-ink">
              <EyeOff className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-lg font-extrabold">Nothing to show yet</p>
            <p className="text-sm font-medium text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
          </div>
        ) : null}
      </div>
    </main>
  );
}
