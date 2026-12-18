import { describe, expect, it } from 'vitest';

import { defaultSettings, moveCard, setCardOptions, setCardVisible, validateSettings } from '@/settings';

import { parseSettingsFile, settingsFileName, settingsToJson } from './settings-file';

describe('settings export and import', () => {
  it('round-trips an export', () => {
    const settings = setCardOptions(
      setCardVisible(moveCard(defaultSettings(), 'coolify', 0), 'wanikani', false),
      'time',
      { clocks: [{ label: 'NY', timeZone: 'America/New_York' }] }
    );
    const text = settingsToJson(settings);
    expect(JSON.parse(text)).toEqual({ version: 1, cards: expect.any(Array) });
    expect(parseSettingsFile(text)).toEqual({ ok: true, settings });
    // An export is exactly what PUT /api/settings accepts.
    expect(validateSettings(JSON.parse(text))).toEqual({ ok: true, settings });
  });

  it('imports the provisional #31 file and returns its theme for this device', () => {
    const result = parseSettingsFile(JSON.stringify({ theme: 'dark', hiddenCards: ['coolify', 'topsites'] }));
    expect(result).toEqual({ ok: true, settings: setCardVisible(defaultSettings(), 'coolify', false), theme: 'dark' });
  });

  it('keeps unknown cards and adds missing ones', () => {
    const result = parseSettingsFile(JSON.stringify({ version: 1, cards: [{ id: 'retired', visible: false }] }));
    expect(result.ok && result.settings.cards.map((card) => card.id)).toEqual(['retired', 'time', 'calendar', 'currency', 'wanikani', 'server', 'coolify']);
  });

  it('gives a clear error for bad files', () => {
    expect(parseSettingsFile('not json')).toEqual({ ok: false, error: 'That file is not JSON.' });
    expect(parseSettingsFile('[]')).toEqual({ ok: false, error: "That file can't be imported: Settings must be a JSON object." });
    expect(parseSettingsFile('{"version": 3, "cards": []}')).toMatchObject({ ok: false, error: expect.stringMatching(/newer Start/) });
    expect(parseSettingsFile('{"version": 1, "cards": [{"id": "time", "visible": true, "options": {"clocks": "UK"}}]}')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/clocks must be a list/)
    });
  });

  it('names the file by date', () => {
    expect(settingsFileName(new Date('2026-12-19T10:00:00Z'))).toBe('start-settings-2026-12-19.json');
  });
});
