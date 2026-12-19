import { useMemo } from 'react';
import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { settingsCardInfos } from '@/components/settings/card-list-items';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { Badge } from '@/components/ui/badge';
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

  const cardCount = `${shown.length} ${shown.length === 1 ? 'card' : 'cards'}`;
  const updated = data.generatedAt ? `updated ${formatDateTime(data.generatedAt)}` : 'waiting for data';

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-frame bg-background">
        <div className="flex items-center justify-between gap-[2ch] px-4 py-2 sm:px-6 lg:px-8">
          <h1 className="flex min-w-0 items-center text-sm font-bold">
            <span className="sr-only">Start</span>
            <span className="truncate whitespace-pre" aria-hidden="true">
              <span className="text-muted-foreground">start:~</span>
              <span className="text-primary">$</span>
              <span className="hidden sm:inline"> ./dashboard --watch</span>{' '}
            </span>
            <span className="cursor shrink-0" aria-hidden="true" />
          </h1>

          <div className="flex shrink-0 items-center gap-[1ch]">
            <p className="mr-[1ch] hidden text-xs text-muted-foreground md:block">{updated}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (catalog.error) {
                  void catalog.reload();
                }
                void settings.reload();
                void refresh();
              }}
              disabled={loading}
            >
              <span className={loading ? 'spinner w-[1ch] text-primary' : 'w-[1ch] text-primary'} aria-hidden="true">
                {loading ? null : '>'}
              </span>
              Refresh
            </Button>
            <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
          </div>
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {shownError ? (
          <p className="pane flex items-start gap-[1ch] px-3 py-2 text-sm" role="alert">
            <Badge variant="destructive" aria-hidden="true">
              FAIL
            </Badge>
            <span className="min-w-0 break-words">{shownError}</span>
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
          <div className="pane mx-auto w-full max-w-xl px-4 py-6 text-sm">
            <p className="font-bold">
              <span className="text-primary">$</span> ls cards/
            </p>
            <p className="mt-1 text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
          </div>
        ) : null}
      </main>

      <footer className="flex items-center gap-[1ch] border-t border-frame px-4 py-1.5 text-xs text-muted-foreground sm:px-6 lg:px-8">
        <span className="inverse shrink-0 px-[1ch] font-bold">start</span>
        <span className="shrink-0">{cardCount}</span>
        <span aria-hidden="true">|</span>
        <span className="truncate">{updated}</span>
      </footer>
    </div>
  );
}
