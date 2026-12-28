import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import type { CardProps } from '@/cards/types';
import type { SystemSection } from '@/types/dashboard';
import { samplePayloads } from '../../../scripts/sample/data';

import { SystemPanel } from './system-panel';

/** The text of the Disk box, and how many bars the card has (memory has one too). */
const disk = (data: SystemSection): { text: string; bars: number } => {
  const html = renderToStaticMarkup(createElement(SystemPanel, { data } as CardProps<'server'>));
  return { text: html.slice(html.indexOf('Disk')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), bars: html.split('width:').length - 1 };
};

it('shows how full the disk is, and "n/a" without a bar when that is not known', () => {
  const { server } = samplePayloads(new Date());
  expect(disk(server)).toEqual({ text: expect.stringMatching(/^Disk 62% 310/), bars: 2 });
  expect(disk({ ...server, disk: undefined })).toEqual({ text: expect.stringMatching(/^Disk n\/a Disk metrics unavailable/), bars: 1 });
});
