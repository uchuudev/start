import { useCallback, useEffect, useRef, useState } from 'react';

import { checkBuild } from '@/lib/build-id';
import type { CardInfo, CardPayloads, CardsResponse, DataCardId } from '@/types/cards';

type DashboardData = Partial<CardPayloads> & {
  generatedAt: string | null;
};

type DashboardState = {
  data: DashboardData;
  error: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

type CardCatalogState = {
  /** `null` until `/api/cards` has answered. */
  cards: CardInfo[] | null;
  error: string | null;
  reload: () => Promise<void>;
};

/** Loads `GET /api/cards` once: which cards exist and which are configured on the server. */
export const useCardCatalog = (): CardCatalogState => {
  const [cards, setCards] = useState<CardInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/cards', { headers: { Accept: 'application/json' } });
      checkBuild(response);
      if (!response.ok) {
        throw new Error(`cards request failed with ${response.status}`);
      }
      setCards(((await response.json()) as CardsResponse).cards);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'cards request failed');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { cards, error, reload };
};

const userTimeZone = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

const fetchCard = async <K extends DataCardId>(id: K): Promise<CardPayloads[K]> => {
  const timeZone = userTimeZone();
  const response = await fetch(`/api/dashboard/${id}`, {
    headers: {
      Accept: 'application/json',
      ...(timeZone ? { 'X-Time-Zone': timeZone } : {})
    }
  });
  checkBuild(response);

  if (!response.ok) {
    throw new Error(`${id} request failed with ${response.status}`);
  }

  return (await response.json()) as CardPayloads[K];
};

/**
 * Loads the given server cards and refreshes them every minute. Hidden and unconfigured cards are
 * not fetched. A change of `optionsKey` (the cards' options from the settings) reloads them at once.
 */
export const useDashboard = (enabled: readonly DataCardId[], optionsKey = ''): DashboardState => {
  const [data, setData] = useState<DashboardData>({ generatedAt: null });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const refreshId = useRef(0);
  const enabledKey = enabled.join(',');

  const refresh = useCallback(async (): Promise<void> => {
    const ids = enabledKey ? (enabledKey.split(',') as DataCardId[]) : [];
    const currentRefresh = refreshId.current + 1;
    refreshId.current = currentRefresh;
    setPending(ids.length);
    setError(null);

    await Promise.all(
      ids.map(async (id) => {
        try {
          const payload = await fetchCard(id);
          if (refreshId.current !== currentRefresh) {
            return;
          }

          setData((current) => ({
            ...current,
            generatedAt: new Date().toISOString(),
            [id]: payload
          }));
        } catch (nextError) {
          if (refreshId.current !== currentRefresh) {
            return;
          }

          setError((current) => {
            const message = nextError instanceof Error ? nextError.message : `${id} request failed`;
            return current ? `${current}; ${message}` : message;
          });
        } finally {
          if (refreshId.current === currentRefresh) {
            setPending((current) => Math.max(0, current - 1));
          }
        }
      })
    );
    // `optionsKey` is a dependency only so that changed options reload the cards.
  }, [enabledKey, optionsKey]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      void refresh();
    }, 60_000);

    return () => window.clearInterval(interval);
  }, [refresh]);

  return {
    data,
    error,
    loading: pending > 0,
    refresh
  };
};
