// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSettingsSync, initialSettingsSyncState, type SettingsSync } from '@/hooks/settings-sync';
import { useCardCatalog } from '@/hooks/use-dashboard';
import { SettingsRequestError, type SettingsReply } from '@/lib/settings-api';
import { defaultSettings, setCardOptions, storedCardOptions, type SettingsDocument } from '@/settings';

import { settingsCardInfos } from './card-list-items';
import { SettingsPanel } from './settings-panel';
import type { SettingsCardInfo } from './types';

/** A made-up settings server that other devices can write to as well. */
const createServer = (first: SettingsDocument) => {
  let settings = first;
  let version = 1;
  let broken = false;
  let gate: Promise<void> = Promise.resolve();
  const reply = (): SettingsReply => ({ settings, etag: String(version), storage: { writable: true, persisted: true, recovered: false } }) as SettingsReply;
  return {
    get settings() {
      return settings;
    },
    set broken(value: boolean) {
      broken = value;
    },
    /** Holds saves back until the returned function is called. */
    hold: (): (() => void) => {
      let release = (): void => undefined;
      gate = new Promise((resolve) => (release = resolve));
      return release;
    },
    write: (next: SettingsDocument) => {
      settings = next;
      version += 1;
    },
    fetchSettings: async () => reply(),
    putSettings: async (next: SettingsDocument, etag?: string) => {
      await gate;
      if (broken) {
        throw new SettingsRequestError('Not saved.', 503);
      }
      if (etag !== String(version)) {
        throw new SettingsRequestError('Changed.', 409, undefined, reply());
      }
      settings = next;
      version += 1;
      return reply();
    }
  };
};

const calendarDefaults = { lookAheadDays: 31, limit: 6 };
const currencyDefaults = { base: 'GBP', symbols: ['USD', 'JPY'] };
const cardsWith = (calendar: object, currency: object = currencyDefaults): SettingsCardInfo[] =>
  settingsCardInfos(null).map((card) => {
    const defaultOptions = card.id === 'calendar' ? calendar : card.id === 'currency' ? currency : card.defaultOptions;
    return { ...card, defaultOptions } as SettingsCardInfo;
  });
let cards: SettingsCardInfo[];
const withCalendar = (options: { lookAheadDays?: number; limit?: number }): SettingsDocument => setCardOptions(defaultSettings(), 'calendar', options);

let root: Root;
let sync: SettingsSync;
let server: ReturnType<typeof createServer>;

const input = (label: string): HTMLInputElement => {
  const id = [...document.querySelectorAll('label')].find((each) => each.textContent === label)?.htmlFor ?? '';
  return document.getElementById(id) as HTMLInputElement;
};
const button = (name: string): HTMLButtonElement =>
  [...document.querySelectorAll('button')].find((each) => (each.getAttribute('aria-label') ?? each.textContent?.trim()) === name) as HTMLButtonElement;
const click = (name: string): Promise<void> => act(async () => button(name).click());
const type = (label: string, value: string): Promise<void> =>
  act(async () => {
    const element = input(label);
    // React watches the element's own `value`, so set it the way a browser does.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
const saved = (): object => storedCardOptions(server.settings, 'calendar');

const open = async (options: { lookAheadDays?: number; limit?: number }): Promise<void> => {
  server = createServer(withCalendar(options));
  const App = (): React.JSX.Element => {
    const [state, setState] = useState(initialSettingsSyncState);
    const [ownSync] = useState(() => createSettingsSync(server, setState));
    sync = ownSync;
    const controller = { ...state, update: ownSync.update, reload: ownSync.reload, dismissError: ownSync.dismissError };
    return createElement(SettingsPanel, { theme: 'system', onThemeChange: () => undefined, controller, cards });
  };
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(App)));
  await act(async () => void (await sync.reload()));
  await click('Settings');
  await click('Calendar options');
};

beforeEach(() => {
  cards = cardsWith(calendarDefaults);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('confirm', () => true);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

describe('a card whose options have not loaded', () => {
  it('says so when loading failed, and shows them after a retry', async () => {
    const answers = [
      new Response('down', { status: 500 }),
      Response.json({ buildId: '1', cards: [{ id: 'calendar', title: 'Calendar', configured: true, defaultOptions: { lookAheadDays: 31, limit: 6 } }] })
    ];
    let answer = (_response: Response): void => undefined;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))));
    server = createServer(defaultSettings());
    const App = (): React.JSX.Element => {
      const catalog = useCardCatalog();
      const [state, setState] = useState(initialSettingsSyncState);
      const [ownSync] = useState(() => createSettingsSync(server, setState));
      sync = ownSync;
      return createElement(SettingsPanel, {
        theme: 'system',
        onThemeChange: () => undefined,
        controller: { ...state, update: ownSync.update, reload: ownSync.reload, dismissError: ownSync.dismissError },
        cards: settingsCardInfos(catalog.cards),
        cardsFailed: catalog.error !== null,
        onRetryCards: () => void catalog.reload()
      });
    };
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(createElement(App)));
    await click('Settings');
    await click('Calendar options');
    expect(document.body.textContent).toContain('Loading options…');

    await act(async () => answer(answers[0] as Response));
    expect(document.body.textContent).not.toContain('Loading options…');
    expect(document.querySelector('[role=alert]')?.textContent).toContain('The options could not be loaded.');

    await click('Retry');
    await act(async () => answer(answers[1] as Response));
    expect(document.querySelector('[role=alert]')).toBeNull();
    expect(input('Events to show').value).toBe('6');
  });
});

describe('an options form that stays open', () => {
  it('shows the defaults after a reset, and saves no old value with the next edit', async () => {
    await open({ lookAheadDays: 90, limit: 20 });
    await click('Reset');
    expect(input('Look-ahead (days)').value).toBe('31');
    expect(button('Save').disabled).toBe(true);

    await type('Events to show', '9');
    await click('Save');
    expect(saved()).toEqual({ limit: 9 });
  });

  it('follows an import', async () => {
    await open({ lookAheadDays: 90 });
    await act(async () => void (await sync.update(() => withCalendar({ lookAheadDays: 14 }))));
    expect(input('Look-ahead (days)').value).toBe('14');
    expect(button('Save').disabled).toBe(true);
  });

  it('says what the last action did when an import fails and a reset right after it works', async () => {
    await open({ limit: 20 });
    const release = server.hold();
    server.broken = true;
    const put = vi.spyOn(server, 'putSettings');
    const picker = document.querySelector('input[type=file]') as HTMLInputElement;
    const choose = (text: string): Promise<void> => {
      Object.defineProperty(picker, 'files', { configurable: true, value: [new File([text], 'settings.json')] });
      return act(async () => void picker.dispatchEvent(new Event('change', { bubbles: true })));
    };
    const message = (): string | null | undefined => document.querySelector('[aria-live=polite]')?.textContent;
    await choose(JSON.stringify(withCalendar({ limit: 9 })));
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));

    await click('Reset');
    put.mockImplementationOnce(async (next) => {
      server.write(next);
      return server.fetchSettings();
    });
    await act(async () => release());
    expect(saved()).toEqual({});
    expect(message()).toBe('Settings reset.');

    server.broken = false;
    const releaseReset = server.hold();
    server.write(withCalendar({ limit: 20 }));
    await act(async () => void (await sync.reload()));
    await click('Reset');
    await choose('nope');
    const refused = message();
    expect(refused).toMatch(/JSON/);
    await act(async () => releaseReset());
    expect(saved()).toEqual({});
    expect(message()).toBe(refused);
  });

  it('follows a change from another device, and drops an edit of the same field', async () => {
    await open({ lookAheadDays: 90, limit: 20 });
    await type('Look-ahead (days)', '60');
    await type('Events to show', '9');
    server.write(withCalendar({ lookAheadDays: 14, limit: 20 }));
    await act(async () => void (await sync.reload()));

    expect(input('Look-ahead (days)').value).toBe('14');
    expect(input('Events to show').value).toBe('9');
    await click('Save');
    expect(saved()).toEqual({ lookAheadDays: 14, limit: 9 });
  });

  it('writes nothing over a change it had not seen yet', async () => {
    await open({ lookAheadDays: 90 });
    await type('Events to show', '9');
    server.write(withCalendar({ lookAheadDays: 14 }));
    await click('Save');

    expect(saved()).toEqual({ lookAheadDays: 14 });
    expect(input('Look-ahead (days)').value).toBe('14');
  });

  it('does not bring an edit back when the old value returns', async () => {
    await open({ lookAheadDays: 90 });
    await type('Look-ahead (days)', '60');
    for (const lookAheadDays of [14, 90]) {
      server.write(withCalendar({ lookAheadDays }));
      await act(async () => void (await sync.reload()));
    }
    expect(input('Look-ahead (days)').value).toBe('90');
  });

  it('keeps an edit when Save is pressed twice and the save fails', async () => {
    await open({ limit: 20 });
    const release = server.hold();
    server.broken = true;
    await type('Events to show', '9');
    await click('Save');
    await click('Save');
    expect(input('Events to show').value).toBe('9');
    await act(async () => release());
    expect(input('Events to show').value).toBe('9');
  });

  it('keeps what is typed in another field during a save', async () => {
    await open({ limit: 20 });
    const release = server.hold();
    await type('Events to show', '9');
    await click('Save');
    await type('Look-ahead (days)', '60');
    await act(async () => release());
    expect(saved()).toEqual({ limit: 9 });
    expect(input('Look-ahead (days)').value).toBe('60');
    expect(input('Events to show').value).toBe('9');
  });

  it('keeps what is typed in the same field during a save', async () => {
    await open({ limit: 20 });
    const release = server.hold();
    await type('Events to show', '9');
    await click('Save');
    await type('Events to show', '12');
    await act(async () => release());
    expect(saved()).toEqual({ limit: 9 });
    expect(input('Events to show').value).toBe('12');
    await click('Save');
    expect(saved()).toEqual({ limit: 12 });
    expect(button('Save').disabled).toBe(true);
  });

  it('keeps the edits when saving or resetting fails', async () => {
    await open({ lookAheadDays: 90 });
    await type('Events to show', '9');
    server.broken = true;
    await click('Save');
    await click('Reset');
    expect(input('Events to show').value).toBe('9');
    expect(input('Look-ahead (days)').value).toBe('90');

    server.broken = false;
    await click('Save');
    expect(saved()).toEqual({ lookAheadDays: 90, limit: 9 });
  });
});

describe('a default the form would not accept', () => {
  it('does not stop another field from being saved', async () => {
    cards = cardsWith({ lookAheadDays: 31, limit: 60 });
    await open({});
    await type('Look-ahead (days)', '14');
    await click('Save');
    expect(saved()).toEqual({ lookAheadDays: 14 });

    await type('Events to show', '70');
    await click('Save');
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Events to show must be a whole number from 1 to 50.');
    expect(saved()).toEqual({ lookAheadDays: 14 });
  });

  const savedCurrency = (): object => storedCardOptions(server.settings, 'currency');

  it.each([
    ['is empty', []],
    ['includes the new base', ['USD', 'JPY']]
  ])('does not stop the base currency from being saved when the list %s', async (_label, symbols) => {
    cards = cardsWith(calendarDefaults, { base: 'GBP', symbols });
    await open({});
    await click('Currency options');
    await type('Base currency', 'usd');
    await click('Save');
    expect(savedCurrency()).toEqual({ base: 'USD' });
  });

  it('still refuses a chosen currency that is also the base', async () => {
    await open({});
    await click('Currency options');
    await type('Compare with', 'GBP, USD');
    await click('Save');
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Compare with must not include the base currency GBP.');
    expect(savedCurrency()).toEqual({});

    await type('Compare with', 'USD, EUR');
    await click('Save');
    await type('Base currency', 'EUR');
    await click('Save');
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Compare with must not include the base currency EUR.');
    expect(savedCurrency()).toEqual({ symbols: ['USD', 'EUR'] });
  });
});
