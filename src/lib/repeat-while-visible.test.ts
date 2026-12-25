import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { catchUpMs, repeatWhileVisible, type VisibilitySource } from './repeat-while-visible';

const minute = 60_000;

const fakePage = (visibilityState: DocumentVisibilityState = 'visible') => {
  const page = Object.assign(new EventTarget(), { visibilityState });
  return {
    page: page as unknown as VisibilitySource,
    show: (state: DocumentVisibilityState): void => {
      page.visibilityState = state;
      page.dispatchEvent(new Event('visibilitychange'));
    }
  };
};

describe('repeatWhileVisible', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs at once and then every interval while visible', () => {
    const run = vi.fn();
    repeatWhileVisible(run, minute, fakePage().page);
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3 * minute);
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('loads a page opened in the background once, then waits until it is shown', () => {
    const run = vi.fn();
    const { page, show } = fakePage('hidden');
    repeatWhileVisible(run, minute, page);
    vi.advanceTimersByTime(60 * minute);
    expect(run).toHaveBeenCalledTimes(1);
    show('visible');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('runs on return after a missed turn, again shortly after, then every interval', () => {
    const run = vi.fn();
    const { page, show } = fakePage();
    repeatWhileVisible(run, minute, page);
    show('hidden');
    vi.advanceTimersByTime(10 * minute);
    expect(run).toHaveBeenCalledTimes(1);
    show('visible');
    expect(run).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(catchUpMs);
    expect(run).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(minute - 1);
    expect(run).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('keeps the rhythm when the page is hidden for less than an interval', () => {
    const run = vi.fn();
    const { page, show } = fakePage();
    repeatWhileVisible(run, minute, page);
    vi.advanceTimersByTime(20_000);
    show('hidden');
    vi.advanceTimersByTime(20_000);
    show('visible');
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(20_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('stops for good', () => {
    const run = vi.fn();
    const { page, show } = fakePage();
    const stop = repeatWhileVisible(run, minute, page);
    stop();
    show('hidden');
    vi.advanceTimersByTime(5 * minute);
    show('visible');
    vi.advanceTimersByTime(5 * minute);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
