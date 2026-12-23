import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { CardProps } from '@/cards/types';
import type { CoolifySection } from '@/types/dashboard';

import { CoolifyPanel } from './coolify-panel';

const render = (data: CoolifySection): string => renderToStaticMarkup(createElement(CoolifyPanel, { data } as CardProps<'coolify'>));
const apps: CoolifySection['apps'] = [{ id: 'application:1', kind: 'application', name: 'blog', status: 'running', state: 'up' }];

describe('CoolifyPanel', () => {
  it('shows the error next to the applications when only the services failed', () => {
    const html = render({ status: 'error', message: 'Services are missing from this list.', apps });
    expect(html).toContain('Services are missing from this list.');
    expect(html).toContain('blog');
  });

  it('shows a message once without applications, and none when all is well', () => {
    expect(render({ status: 'error', message: 'Unavailable.', apps: [] }).split('Unavailable.')).toHaveLength(2);
    expect(render({ status: 'ready', message: 'Not an error.', apps })).not.toContain('Not an error.');
  });
});
