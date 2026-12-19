import { describe, expect, it } from 'vitest';

import { defaultSettings, moveCard, setCardOptions, setCardVisible } from '@/settings';
import type { CardInfo } from '@/types/cards';

import { cardListItems, settingsCardInfos } from './card-list-items';

describe('settings card list', () => {
  it('uses the client registry until /api/cards has loaded', () => {
    const infos = settingsCardInfos(null);
    expect(infos.map((info) => [info.id, info.configured])).toEqual([
      ['time', true],
      ['calendar', true],
      ['currency', true],
      ['wanikani', true],
      ['server', true],
      ['coolify', true]
    ]);
    expect(infos.find((info) => info.id === 'time')?.defaultOptions).toEqual({ clocks: expect.any(Array) });
    expect(infos.find((info) => info.id === 'currency')?.defaultOptions).toBeNull();
  });

  it('lists cards in saved order with visibility, stored options and the server catalog', () => {
    const catalog: CardInfo[] = [
      { id: 'coolify', title: 'Coolify', description: 'Apps', source: 'server', configured: false, defaultOptions: { hidden: [] } }
    ];
    const settings = setCardOptions(setCardVisible(moveCard(defaultSettings(), 'coolify', 0), 'time', false), 'coolify', { hidden: ['x'] });
    const items = cardListItems(settings, settingsCardInfos(catalog));

    expect(items.map((item) => item.id)).toEqual(['coolify', 'time', 'calendar', 'currency', 'wanikani', 'server']);
    expect(items[0]).toMatchObject({ configured: false, storedOptions: { hidden: ['x'] }, hasOptions: true, defaultOptions: { hidden: [] } });
    expect(items[1]).toMatchObject({ id: 'time', visible: false });
    expect(items.find((item) => item.id === 'server')?.hasOptions).toBe(false);
  });
});
