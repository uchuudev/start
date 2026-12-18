import { describe, expect, it } from 'vitest';

import { defaultSettings, parseSettings, resolveTheme } from './settings';

describe('parseSettings', () => {
  it('falls back to defaults for anything that is not an object', () => {
    expect(parseSettings(null)).toEqual(defaultSettings);
    expect(parseSettings('dark')).toEqual(defaultSettings);
    expect(parseSettings([1, 2])).toEqual(defaultSettings);
  });

  it('round-trips exported settings', () => {
    const settings = {
      version: 1 as const,
      theme: 'dark' as const,
      hiddenCards: ['wanikani' as const, 'coolify' as const],
      hideUnconfigured: false,
      clocks: [{ label: 'NYC', timeZone: 'America/New_York' }]
    };
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('drops unknown cards, bad themes, invalid clocks and extra keys', () => {
    expect(
      parseSettings({
        theme: 'neon',
        hiddenCards: ['coolify', 'topsites', 42],
        hideUnconfigured: 'yes',
        clocks: [{ label: 'Mars', timeZone: 'Mars/Olympus' }, { label: '', timeZone: 'UTC' }, 'x'],
        token: 'should-not-survive'
      })
    ).toEqual({ ...defaultSettings, hiddenCards: ['coolify'] });
  });
});

describe('resolveTheme', () => {
  it('follows the system only in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});
