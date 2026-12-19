import { useState } from 'react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CardProps } from '@/cards/types';
import type { CoolifyApp, CoolifyAppState } from '@/types/dashboard';

type CoolifyPanelProps = CardProps<'coolify'>;

/** Boot-log tags, four characters wide so the names line up. */
const stateTag: Record<CoolifyAppState, { variant: 'ok' | 'warn' | 'destructive' | 'outline'; text: string }> = {
  up: { variant: 'ok', text: ' OK ' },
  degraded: { variant: 'warn', text: 'WARN' },
  down: { variant: 'destructive', text: 'FAIL' },
  unknown: { variant: 'outline', text: ' ?? ' }
};

const AppIcon = ({ app }: { app: CoolifyApp }): React.JSX.Element | null => {
  const [failed, setFailed] = useState(false);

  if (!app.faviconUrl || failed) {
    return null;
  }

  return <img className="h-4 w-4 shrink-0" src={app.faviconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
};

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : 'no public url']
    .filter(Boolean)
    .join(' · ');
  const status = app.health && app.health !== 'healthy' ? `${app.status} · ${app.health}` : app.status;
  const tag = stateTag[app.state];
  const name = (
    <>
      <AppIcon app={app} />
      <span className="truncate font-bold">{app.name}</span>
      {app.url ? (
        <span className="shrink-0 text-primary group-hover:text-inherit" aria-hidden="true">
          -&gt;
        </span>
      ) : null}
    </>
  );

  return (
    <li className="flex items-start gap-[1ch] py-1.5" data-state={app.state}>
      <Badge variant={tag.variant} className="mt-px" aria-hidden="true">
        {tag.text}
      </Badge>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-[1ch]">
          {app.url ? (
            <a
              href={app.url}
              className="group -mx-[0.5ch] flex min-w-0 items-center gap-[1ch] px-[0.5ch] hover:bg-foreground hover:text-background"
              target="_blank"
              rel="noreferrer"
            >
              {name}
            </a>
          ) : (
            <span className="flex min-w-0 items-center gap-[1ch]">{name}</span>
          )}
          <span
            className={app.state === 'up' ? 'shrink-0 text-xs text-muted-foreground' : 'shrink-0 text-xs font-bold'}
            title={app.health ? `${app.status} (${app.health})` : app.status}
          >
            {status}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </li>
  );
};

const summary = (apps: CoolifyApp[]): string => {
  if (!apps.length) {
    return 'Applications and deployment state';
  }

  const up = apps.filter((app) => app.state === 'up').length;
  return `${up} of ${apps.length} running`;
};

export const CoolifyPanel = ({ data: coolify }: CoolifyPanelProps): React.JSX.Element => {
  const apps = coolify?.apps ?? [];

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <CardTitle command="coolify status">Coolify</CardTitle>
        <CardDescription>{summary(apps)}</CardDescription>
      </CardHeader>
      <CardContent className="sm:py-3">
        {apps.length ? (
          <ul className="divide-y divide-dashed">
            {apps.map((app) => (
              <AppRow key={app.id} app={app} />
            ))}
          </ul>
        ) : (
          <PanelMessage
            tone={coolify ? (coolify.status === 'error' ? 'error' : 'warn') : 'info'}
            message={
              coolify?.status === 'ready' ? 'Coolify returned no applications.' : (coolify?.message ?? 'Loading Coolify applications…')
            }
          />
        )}
      </CardContent>
    </Card>
  );
};
