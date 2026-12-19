import { describe, expect, it } from 'vitest';

import { createBuildWatcher } from './build-id';

describe('createBuildWatcher', () => {
  it('reports a change only once, after a first id was seen', () => {
    const watcher = createBuildWatcher();
    expect(watcher.observe(null)).toBe(false);
    expect(watcher.observe('11.0.0-a')).toBe(false);
    expect(watcher.observe('11.0.0-a')).toBe(false);
    expect(watcher.observe(undefined)).toBe(false);
    expect(watcher.observe('11.0.0-b')).toBe(true);
    expect(watcher.observe('11.0.0-c')).toBe(false);
  });
});
