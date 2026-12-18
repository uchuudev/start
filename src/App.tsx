import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';

import { CardView, cardComponents, isDataCard } from '@/cards/registry';
import { settingsCardInfos } from '@/components/settings/card-list-items';
import { SettingsPanel } from '@/components/settings/settings-panel';
import { Button } from '@/components/ui/button';
import { useCardCatalog, useDashboard } from '@/hooks/use-dashboard';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';
import { cardOptionsById, resolveCardOptions, visibleCardIds } from '@/settings';
import type { CardId, CardOptions, ClientCardId, DataCardId } from '@/types/cards';

const weekdayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const dayFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const clockFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

const greeting = (now: Date): string => {
  const hour = now.getHours();
  return hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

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

  const now = new Date();
  const refreshAll = (): void => {
    if (catalog.error) {
      void catalog.reload();
    }
    void settings.reload();
    void refresh();
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-[100rem] px-5 pb-20 pt-6 sm:px-10 sm:pt-10 lg:px-16 lg:pt-14">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{greeting(now)}</p>
          <h1 className="mt-1 text-[1.75rem] font-light leading-tight tracking-[-0.03em] sm:text-4xl">
            {weekdayFormatter.format(now)}
            <span className="text-muted-foreground"> {dayFormatter.format(now)}</span>
          </h1>
        </div>
        <div className="-mr-2 flex shrink-0 items-center gap-0.5">
          <p className="numeric mr-2 hidden text-[0.8125rem] text-muted-foreground sm:block" aria-live="off">
            {data.generatedAt ? `Updated ${clockFormatter.format(new Date(data.generatedAt))}` : loading ? 'Updating…' : ''}
          </p>
          <Button type="button" variant="ghost" size="icon" onClick={refreshAll} disabled={loading} aria-label="Refresh" title="Refresh">
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
          </Button>
          <SettingsPanel theme={theme} onThemeChange={setTheme} controller={settings} cards={cards} />
        </div>
      </header>

      {shownError ? (
        <p className="mt-6 flex items-baseline gap-2.5 text-sm text-muted-foreground" role="alert">
          <span className="h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full bg-destructive" aria-hidden="true" />
          <span className="min-w-0 break-words">{shownError}</span>
        </p>
      ) : null}

      <div className="dashboard-masonry mt-10 sm:mt-14 lg:mt-16">
        {shown.map((id) => (
          <div key={id} className="contents" data-card={id}>
            <CardView id={id} data={data} options={clientOptions(id)} />
          </div>
        ))}
      </div>

      {settingsKnown && !shown.length ? (
        <div className="mx-auto max-w-sm py-24 text-center">
          <p className="text-lg font-light tracking-[-0.01em]">Nothing to show</p>
          <p className="mt-1.5 text-sm text-muted-foreground">All cards are hidden. Turn some back on in settings.</p>
        </div>
      ) : null}
    </main>
  );
}
