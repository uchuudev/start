/** Response header the server sets on every `/api` JSON response (see `server/build-id.ts`). */
export const buildIdHeader = 'X-Start-Build';

export type BuildWatcher = {
  /** Records a build id from a response; returns true the first time it differs from the first one seen. */
  observe: (id: string | null | undefined) => boolean;
};

/**
 * Remembers the first build id this tab saw. When a later response carries another one, the server
 * was redeployed: card ids or payloads may have changed, so the tab should reload (once).
 */
export const createBuildWatcher = (): BuildWatcher => {
  let first: string | undefined;
  let changed = false;
  return {
    observe: (id) => {
      if (!id || changed) {
        return false;
      }
      if (first === undefined) {
        first = id;
        return false;
      }
      if (id !== first) {
        changed = true;
        return true;
      }
      return false;
    }
  };
};

const watcher = createBuildWatcher();

/** Checks a response's build id and reloads the page once after a deploy. */
export const checkBuild = (response: Response): void => {
  if (watcher.observe(response.headers.get(buildIdHeader)) && typeof window !== 'undefined') {
    window.location.reload();
  }
};
