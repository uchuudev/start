import { describe, expect, it } from 'vitest';

import {
  cardOptionsById,
  isCardVisible,
  jsonEqual,
  moveCard,
  orderedCards,
  reorderCards,
  resolveCardOptions,
  setCardOptions,
  setCardVisible,
  settingsEqual,
  visibleCardIds
} from '../document';
import { defaultSettings, type SettingsDocument } from '../schema';

const withUnknown: SettingsDocument = {
  version: 1,
  cards: [
    { id: 'server', visible: true },
    { id: 'gone', visible: true, options: { keep: 'me' } },
    { id: 'time', visible: false }
  ]
};

const ids = (settings: SettingsDocument): string[] => settings.cards.map((card) => card.id);

describe('order and visibility', () => {
  it('lists known cards in saved order, then new cards', () => {
    expect(orderedCards(withUnknown).map((card) => card.id)).toEqual(['server', 'time', 'calendar', 'currency', 'wanikani', 'coolify']);
  });

  it('shows visible, available cards only', () => {
    expect(visibleCardIds(withUnknown)).toEqual(['server', 'calendar', 'currency', 'wanikani', 'coolify']);
    expect(visibleCardIds(withUnknown, (id) => id !== 'coolify' && id !== 'calendar')).toEqual(['server', 'currency', 'wanikani']);
    expect(isCardVisible(withUnknown, 'time')).toBe(false);
    expect(isCardVisible(withUnknown, 'coolify')).toBe(true);
  });

  it('moves a card within the known cards and keeps unknown entries', () => {
    const moved = moveCard(withUnknown, 'coolify', 0);
    expect(orderedCards(moved).map((card) => card.id)).toEqual(['coolify', 'server', 'time', 'calendar', 'currency', 'wanikani']);
    expect(moved.cards.find((card) => card.id === 'gone')).toEqual({ id: 'gone', visible: true, options: { keep: 'me' } });
    expect(ids(moveCard(defaultSettings(), 'time', 99)).at(-1)).toBe('time');
    expect(moveCard(defaultSettings(), 'time', 0)).toEqual(defaultSettings());
  });

  it('reorders from a partial list, the rest keeping its order', () => {
    expect(ids(reorderCards(defaultSettings(), ['coolify', 'calendar', 'coolify']))).toEqual(['coolify', 'calendar', 'time', 'currency', 'wanikani', 'server']);
  });

  it('switches visibility without touching other cards or the input', () => {
    const before = defaultSettings();
    const after = setCardVisible(before, 'wanikani', false);
    expect(after.cards.filter((card) => !card.visible).map((card) => card.id)).toEqual(['wanikani']);
    expect(before.cards.every((card) => card.visible)).toBe(true);
  });
});

describe('options', () => {
  it('stores, resolves over defaults and clears options', () => {
    const withOptions = setCardOptions(defaultSettings(), 'calendar', { limit: 3 });
    expect(resolveCardOptions(withOptions, 'calendar', { lookAheadDays: 31, limit: 6 })).toEqual({ lookAheadDays: 31, limit: 3 });
    expect(cardOptionsById(withOptions)).toEqual({ calendar: { limit: 3 } });

    const cleared = setCardOptions(withOptions, 'calendar', undefined);
    expect(cleared.cards.find((card) => card.id === 'calendar')).toEqual({ id: 'calendar', visible: true });
    expect(setCardOptions(withOptions, 'calendar', {})).toEqual(cleared);
  });

  it('never passes unknown cards’ options to the server registry', () => {
    expect(cardOptionsById(withUnknown)).toEqual({});
  });

  it('compares documents by value', () => {
    expect(settingsEqual(setCardOptions(defaultSettings(), 'currency', { base: 'EUR', symbols: ['USD'] }), {
      version: 1,
      cards: defaultSettings().cards.map((card) => (card.id === 'currency' ? { options: { symbols: ['USD'], base: 'EUR' }, visible: true, id: 'currency' } : card))
    })).toBe(true);
    expect(settingsEqual(defaultSettings(), moveCard(defaultSettings(), 'server', 0))).toBe(false);
  });
});

describe('settingsEqual', () => {
  it('ignores key order and handles very deep values without recursion', () => {
    const deep = (levels: number): unknown => JSON.parse(`${'['.repeat(levels)}1${']'.repeat(levels)}`);
    const withOptions = (options: Record<string, unknown>) => ({ version: 1 as const, cards: [{ id: 'retired', visible: true, options }] });
    expect(settingsEqual(withOptions({ a: 1, b: [1, 2] }), withOptions({ b: [1, 2], a: 1 }))).toBe(true);
    expect(settingsEqual(withOptions({ a: 1 }), withOptions({ a: 2 }))).toBe(false);
    expect(settingsEqual(withOptions({ x: deep(20_000) }), withOptions({ x: deep(20_000) }))).toBe(true);
    expect(settingsEqual(withOptions({ x: deep(20_000) }), withOptions({ x: deep(19_999) }))).toBe(false);
    expect(jsonEqual([1], { 0: 1 })).toBe(false);
    expect(jsonEqual({ a: undefined }, {})).toBe(false);
  });
});
