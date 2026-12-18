import { useState } from 'react';
import { ArrowUpRight, Box, Rocket } from 'lucide-react';

import { PanelHeader } from '@/components/dashboard/panel-header';
import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { CardProps } from '@/cards/types';
import type { CoolifyApp, CoolifyAppState } from '@/types/dashboard';

type CoolifyPanelProps = CardProps<'coolify'>;

const stateVariant: Record<CoolifyAppState, 'ok' | 'warn' | 'destructive' | 'outline'> = {
  up: 'ok',
  degraded: 'warn',
  down: 'destructive',
  unknown: 'outline'
};

const AppIcon = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-card text-muted-foreground">
      {app.faviconUrl && !failed ? (
        <img className="h-5 w-5 rounded" src={app.faviconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <Box className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      )}
    </div>
  );
};

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : 'no public URL'].filter(Boolean).join(', ');
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <AppIcon app={app} />
      <div className="min-w-0">
        <p className="flex items-center gap-1 truncate text-sm font-bold">
          <span className="truncate">{app.name}</span>
          {app.url ? (
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover/app:-translate-y-0.5 group-hover/app:translate-x-0.5"
              aria-hidden="true"
            />
          ) : null}
        </p>
        <p className="truncate text-xs font-medium text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <li
      className="group/app flex items-center justify-between gap-3 rounded-3xl bg-muted p-2.5 pr-3 transition-colors has-[a:hover]:bg-sky-soft"
      data-state={app.state}
    >
      {app.url ? (
        <a href={app.url} className="min-w-0 flex-1 rounded-2xl" target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <div className="min-w-0 flex-1">{content}</div>
      )}
      <Badge variant={stateVariant[app.state]} title={app.health ? `${app.status} (${app.health})` : app.status}>
        <span className="status-dot bg-current" data-live={app.state === 'up'} aria-hidden="true" />
        {app.health && app.health !== 'healthy' ? `${app.status}, ${app.health}` : app.status}
      </Badge>
    </li>
  );
};

const summary = (apps: CoolifyApp[]): string => {
  if (!apps.length) {
    return 'Applications and deployment state';
  }

  const up = apps.filter((app) => app.state === 'up').length;
  return up === apps.length ? `All ${apps.length} running` : `${up} of ${apps.length} running`;
};

export const CoolifyPanel = ({ data: coolify }: CoolifyPanelProps): React.JSX.Element => {
  const apps = coolify?.apps ?? [];

  return (
    <Card className="dashboard-tile">
      <PanelHeader icon={Rocket} tone="lavender" title="Coolify" description={summary(apps)} />
      <CardContent>
        {apps.length ? (
          <ul className="space-y-2">
            {apps.map((app) => (
              <AppRow key={app.id} app={app} />
            ))}
          </ul>
        ) : coolify ? (
          <PanelMessage
            tone={coolify.status === 'ready' ? 'calm' : 'notice'}
            message={coolify.status === 'ready' ? 'Coolify returned no applications.' : (coolify.message ?? 'Coolify did not answer.')}
          />
        ) : (
          <div className="space-y-2" aria-busy="true" aria-label="Loading Coolify applications">
            <Skeleton className="h-[3.75rem] rounded-3xl" />
            <Skeleton className="h-[3.75rem] rounded-3xl" />
            <Skeleton className="h-[3.75rem] rounded-3xl" />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
