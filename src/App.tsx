import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { settingsCardInfos } from '@/components/settings/card-list-items';
import { StatusLine } from '@/components/dashboard/status-line';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { Button } from '@/components/ui/button';
import { useCardCatalog, useDashboard } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';
import { cardOptionsById, resolveCardOptions, visibleCardIds } from '@/settings';
import type { CardId, CardOptions, ClientCardId, DataCardId } from '@/types/cards';

const clockTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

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

  const updatedAt = data.generatedAt ? clockTime.format(new Date(data.generatedAt)) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="flex h-11 items-center gap-3 px-3 sm:gap-4 sm:px-4">
          <h1 className="readout shrink-0 text-xs font-bold uppercase tracking-[0.22em]">Start</h1>
          <StatusLine ids={fetched} data={data} />
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <p className="readout mr-1.5 hidden text-[11px] text-muted-foreground sm:block" title={data.generatedAt ? formatDateTime(data.generatedAt) : undefined}>
              {updatedAt ? (
                <>
                  <span className="uppercase tracking-wider">upd</span> <span className="text-foreground">{updatedAt}</span>
                </>
              ) : (
                'waiting for data'
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Refresh"
              title="Refresh"
              onClick={() => {
                if (catalog.error) {
                  void catalog.reload();
                }
                void settings.reload();
                void refresh();
              }}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden="true" />
            </Button>
            <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
          </div>
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col gap-2.5 p-2.5 sm:p-4">
        {shownError ? (
          <p className="flex items-start gap-2 rounded-md border border-down/40 bg-down/10 px-3 py-2 text-xs" role="alert">
            <span className="lamp mt-1 text-down" aria-hidden="true" />
            <span className="readout min-w-0 break-words">{shownError}</span>
          </p>
        ) : null}

        <div className="deck">
          {shown.map((id) => (
            <div key={id} data-card={id}>
              <CardView id={id} data={data} options={clientOptions(id)} />
            </div>
          ))}
        </div>

        {settingsKnown && !shown.length ? (
          <div className="m-auto flex max-w-sm flex-col items-center gap-2 py-16 text-center">
            <p className="label">No cards on deck</p>
            <p className="text-sm text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
