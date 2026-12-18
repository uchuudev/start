import { useState } from 'react';
import { ArrowUpRight, Box } from 'lucide-react';

import { PanelMessage, PanelSkeleton } from '@/components/dashboard/panel-message';
import { coolifyTone, toneBg, toneText } from '@/components/dashboard/tone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { CardProps } from '@/cards/types';
import type { CoolifyApp, CoolifyAppState } from '@/types/dashboard';

type CoolifyPanelProps = CardProps<'coolify'>;

const stateOrder: CoolifyAppState[] = ['up', 'degraded', 'down', 'unknown'];

const AppIcon = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const [failed, setFailed] = useState(false);

  return app.faviconUrl && !failed ? (
    <img className="h-4 w-4 shrink-0 rounded-sm" src={app.faviconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  ) : (
    <Box className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  );
};

const host = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const tone = coolifyTone[app.state];
  const subtitle = [app.url ? host(app.url) : 'no public url', app.kind === 'service' ? 'service' : app.branch].filter(Boolean).join(' · ');
  const content = (
    <>
      <AppIcon app={app} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium leading-tight">{app.name}</span>
        <span className="readout block truncate text-[11px] leading-tight text-muted-foreground">{subtitle}</span>
      </span>
    </>
  );

  return (
    <li
      className={cn(
        'flex min-w-0 items-center gap-2.5 border-t py-1.5 pl-2 pr-1.5',
        app.state === 'down' && 'bg-down/[0.07]',
        app.state === 'degraded' && 'bg-warn/[0.07]'
      )}
      data-state={app.state}
    >
      <span className={cn('lamp', toneText[tone])} aria-hidden="true" />
      {app.url ? (
        <a href={app.url} className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-sm" target="_blank" rel="noreferrer">
          {content}
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
        </a>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">{content}</div>
      )}
      <span
        className={cn('readout max-w-[45%] shrink-0 text-right text-[11px] font-medium uppercase leading-tight tracking-wide', toneText[tone])}
        title={app.health ? `${app.status} (${app.health})` : app.status}
      >
        <span className="block truncate">{app.status}</span>
        {app.health && app.health !== 'healthy' ? <span className="block truncate font-normal opacity-85">{app.health}</span> : null}
      </span>
    </li>
  );
};

/** "4/6 up" in the header strip. */
const summary = (apps: CoolifyApp[]): string => `${apps.filter((app) => app.state === 'up').length}/${apps.length} up`;

/** The fleet at a glance: one block per app, grouped by state, plus the counts. */
const FleetStrip = ({ apps }: { apps: CoolifyApp[] }): React.JSX.Element => {
  const counts = stateOrder.map((state) => ({ state, count: apps.filter((app) => app.state === state).length })).filter((entry) => entry.count > 0);

  return (
    <div className="flex items-center gap-3 px-3 pb-2.5 pt-3">
      <div className="flex h-1.5 min-w-0 flex-1 gap-0.5" aria-hidden="true">
        {counts.flatMap(({ state, count }) =>
          Array.from({ length: count }, (_, index) => <span key={`${state}-${index}`} className={cn('flex-1 rounded-[1px]', toneBg[coolifyTone[state]])} />)
        )}
      </div>
      <p className="readout flex shrink-0 gap-2.5 text-[11px]">
        {counts.map(({ state, count }) => (
          <span key={state} className={toneText[coolifyTone[state]]}>
            {count} {state}
          </span>
        ))}
      </p>
    </div>
  );
};

export const CoolifyPanel = ({ data: coolify }: CoolifyPanelProps): React.JSX.Element => {
  const apps = coolify?.apps ?? [];
  const failed = coolify?.status === 'error';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Coolify</CardTitle>
        <CardDescription>{apps.length ? summary(apps) : failed ? 'unavailable' : coolify ? 'no apps' : 'connecting…'}</CardDescription>
      </CardHeader>
      {apps.length ? (
        <CardContent className="@container p-0">
          <FleetStrip apps={apps} />
          <ul className="grid grid-cols-1 gap-x-4 px-1 pb-1 @xl:grid-cols-2 @4xl:grid-cols-3 @7xl:grid-cols-4">
            {apps.map((app) => (
              <AppRow key={app.id} app={app} />
            ))}
          </ul>
        </CardContent>
      ) : (
        <CardContent>
          {coolify ? (
            <PanelMessage
              tone={failed ? 'error' : 'info'}
              message={coolify.status === 'ready' ? 'Coolify returned no applications.' : (coolify.message ?? 'Coolify is unavailable.')}
            />
          ) : (
            <PanelSkeleton rows={4} />
          )}
        </CardContent>
      )}
    </Card>
  );
};
