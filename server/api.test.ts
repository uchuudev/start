import { describe, expect, it, vi } from 'vitest';

import { getDashboard, getDashboardCard, listCards } from './api';

const secretEnv = {
  COOLIFY_API_URL: 'https://coolify.example.com',
  COOLIFY_API_TOKEN: 'coolify-secret-token',
  WANIKANI_API_TOKEN: 'wanikani-secret-token'
};

describe('listCards', () => {
  it('lists every card with configured flags and no env values', () => {
    const { cards } = listCards(secretEnv);
    expect(cards.map((card) => [card.id, card.configured])).toEqual([
      ['time', true],
      ['calendar', false],
      ['currency', true],
      ['wanikani', true],
      ['server', true],
      ['coolify', true]
    ]);
    expect(JSON.stringify(cards)).not.toMatch(/secret|example\.com/);
  });

  it('includes the build id', () => {
    expect(listCards(secretEnv).buildId).toMatch(/^\S+$/);
  });
});

describe('getDashboardCard', () => {
  it('rejects unknown and prototype ids', async () => {
    await expect(getDashboardCard('nope', undefined, {})).resolves.toEqual({ status: 'not-found' });
    await expect(getDashboardCard('constructor', undefined, {})).resolves.toEqual({ status: 'not-found' });
    await expect(getDashboardCard('__proto__', undefined, {})).resolves.toEqual({ status: 'not-found' });
  });

  it('does not serve unconfigured or browser-only cards', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDashboardCard('wanikani', undefined, {})).resolves.toEqual({ status: 'not-configured' });
    await expect(getDashboardCard('time', undefined, {})).resolves.toEqual({ status: 'client-only' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('getDashboard', () => {
  it('returns only configured server cards', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ date: '2026-12-18', rates: { USD: 1.2, JPY: 190, EUR: 1.1 } })));

    const dashboard = await getDashboard(undefined, { CURRENCY_BASE: 'GBP', SYSTEM_TEMPERATURE_ROOT: '/nonexistent' });
    expect(Object.keys(dashboard.cards).sort()).toEqual(['currency', 'server']);
    expect(dashboard.cards.currency?.status).toBe('ready');
    expect(dashboard.generatedAt).toEqual(expect.any(String));
    expect(dashboard.buildId).toBe(listCards({}).buildId);
  });
});
