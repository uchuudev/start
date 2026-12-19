import { describe, expect, it } from 'vitest';

import { isLegacySettings, legacyTheme, migrateSettings, readSettings } from '../migrate';
import { defaultSettings } from '../schema';

describe('migrateSettings', () => {
  it('migrates the provisional #31 format (version 0) to version 1', () => {
    const v0 = { theme: 'dark', hiddenCards: ['wanikani', 'coolify', 'topsites', 42] };
    expect(migrateSettings(v0)).toEqual({
      ok: true,
      value: {
        version: 1,
        cards: [
          { id: 'time', visible: true },
          { id: 'calendar', visible: true },
          { id: 'currency', visible: true },
          { id: 'wanikani', visible: false },
          { id: 'server', visible: true },
          { id: 'coolify', visible: false }
        ]
      }
    });
  });

  it('treats a version 0 file without hidden cards as all visible', () => {
    expect(readSettings({ theme: 'light' })).toEqual({ ok: true, settings: defaultSettings() });
    expect(readSettings({ hiddenCards: 'nope' })).toEqual({ ok: true, settings: defaultSettings() });
  });

  it('passes the current version through', () => {
    const v1 = { version: 1, cards: [{ id: 'time', visible: false }] };
    expect(migrateSettings(v1)).toEqual({ ok: true, value: v1 });
  });

  it('refuses newer and unknown versions with a clear message', () => {
    expect(migrateSettings({ version: 2, cards: [] })).toEqual({
      ok: false,
      error: 'These settings are version 2, made by a newer Start; this one reads up to version 1.'
    });
    expect(migrateSettings({ version: -1 })).toMatchObject({ ok: false, error: expect.stringMatching(/not a Start settings file/) });
    expect(migrateSettings({ version: 'one' })).toMatchObject({ ok: false });
    expect(migrateSettings({ something: 'else' })).toMatchObject({ ok: false, error: expect.stringMatching(/not a Start settings file/) });
    expect(migrateSettings('text')).toMatchObject({ ok: false });
  });
});

describe('legacy helpers', () => {
  it('recognises version 0 and reads its theme', () => {
    expect(isLegacySettings({ theme: 'dark', hiddenCards: [] })).toBe(true);
    expect(isLegacySettings({ version: 1, cards: [] })).toBe(false);
    expect(legacyTheme({ theme: 'dark', hiddenCards: [] })).toBe('dark');
    expect(legacyTheme({ theme: 'neon' })).toBeUndefined();
    expect(legacyTheme({ version: 1, theme: 'dark' })).toBeUndefined();
  });
});

describe('readSettings', () => {
  it('migrates, validates and fills in missing cards at the end, keeping unknown ones', () => {
    const result = readSettings({
      version: 1,
      cards: [
        { id: 'coolify', visible: true },
        { id: 'removed-card', visible: true, options: { x: 1 } },
        { id: 'time', visible: false }
      ]
    });
    expect(result.ok && result.settings.cards.map((card) => [card.id, card.visible])).toEqual([
      ['coolify', true],
      ['removed-card', true],
      ['time', false],
      ['calendar', true],
      ['currency', true],
      ['wanikani', true],
      ['server', true]
    ]);
  });

  it('reports validation errors of migrated documents', () => {
    expect(readSettings({ version: 1, cards: [{ id: 'time', visible: 1 }] })).toMatchObject({ ok: false, error: expect.stringMatching(/visible/) });
  });
});
