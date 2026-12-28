import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { defaultClocks } from '@/types/cards';

import { CardOptionsForm } from './card-options-form';

it('names the group of clock inputs, which a <label> cannot do', () => {
  const html = renderToStaticMarkup(
    createElement(CardOptionsForm, { id: 'time', title: 'Time', stored: {}, defaults: { clocks: defaultClocks }, onSave: async () => true })
  );
  const labelId = /role="group" aria-labelledby="([^"]+)"/.exec(html)?.[1];
  expect(labelId).toBeTruthy();
  expect(html).toMatch(new RegExp(`id="${labelId}"[^>]*>Clocks<`));
  expect(html).not.toContain('<label');
});
