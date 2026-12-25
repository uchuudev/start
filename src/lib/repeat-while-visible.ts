/** The parts of `document` this needs; tests pass their own. */
export type VisibilitySource = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

/**
 * After a missed turn the server may answer from its cache while it reloads the card in the
 * background, so a second run soon after picks up the new values.
 */
export const catchUpMs = 5_000;

/**
 * Calls `run` now and then every `intervalMs`, but not while the page is hidden. If a turn was missed,
 * `run` is called as soon as the page is visible again, and once more after `catchUpMs`. Returns a
 * function that stops it.
 */
export const repeatWhileVisible = (run: () => void, intervalMs: number, page: VisibilitySource = document): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let nextAt = 0;

  const wait = (): void => {
    clearTimeout(timer);
    if (page.visibilityState === 'visible') {
      // At most one interval, also when the clock was set back.
      timer = setTimeout(() => turn(), Math.min(intervalMs, Math.max(0, nextAt - Date.now())));
    }
  };
  const turn = (nextMs = intervalMs): void => {
    nextAt = Date.now() + nextMs;
    run();
    wait();
  };
  const onVisibilityChange = (): void => {
    if (page.visibilityState === 'visible' && Date.now() >= nextAt) {
      turn(catchUpMs);
    } else {
      wait();
    }
  };

  page.addEventListener('visibilitychange', onVisibilityChange);
  turn();
  return () => {
    clearTimeout(timer);
    page.removeEventListener('visibilitychange', onVisibilityChange);
  };
};
