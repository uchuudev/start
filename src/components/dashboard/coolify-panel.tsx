import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SkeletonLines } from '@/components/ui/skeleton';
import type { CardProps } from '@/cards/types';
import type { CoolifyApp, CoolifyAppState } from '@/types/dashboard';

type CoolifyPanelProps = CardProps<'coolify'>;

const stateVariant: Record<CoolifyAppState, 'ok' | 'warn' | 'destructive' | 'outline'> = {
  up: 'ok',
  degraded: 'warn',
  down: 'destructive',
  unknown: 'outline'
};

/** The app's favicon, or its initial when it has none (or it fails to load). */
const AppIcon = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium uppercase text-muted-foreground">
      {app.faviconUrl && !failed ? (
        <img className="h-4 w-4 rounded-[3px]" src={app.faviconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{app.name.slice(0, 1)}</span>
      )}
    </div>
  );
};

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : null].filter(Boolean).join(' · ');
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <AppIcon app={app} />
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-[0.9375rem] font-medium leading-6">
          <span className="truncate">{app.name}</span>
          {app.url ? (
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
              aria-hidden="true"
            />
          ) : null}
        </p>
        <p className="truncate text-[0.8125rem] leading-5 text-muted-foreground">{subtitle || 'No public URL'}</p>
      </div>
    </div>
  );

  return (
    <li className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0" data-state={app.state}>
      {app.url ? (
        <a href={app.url} className="group min-w-0 flex-1 rounded-md" target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <div className="min-w-0 flex-1">{content}</div>
      )}
      <Badge variant={stateVariant[app.state]} title={app.health ? `${app.status} (${app.health})` : app.status}>
        {app.health && app.health !== 'healthy' ? `${app.status} · ${app.health}` : app.status}
      </Badge>
    </li>
  );
};

const summary = (apps: CoolifyApp[]): string => {
  if (!apps.length) {
    return 'Applications and services';
  }

  const up = apps.filter((app) => app.state === 'up').length;
  return up === apps.length ? `All ${apps.length} running` : `${up} of ${apps.length} running`;
};

export const CoolifyPanel = ({ data: coolify }: CoolifyPanelProps): React.JSX.Element => {
  const apps = coolify?.apps ?? [];

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <CardTitle>Coolify</CardTitle>
        <CardDescription>{summary(apps)}</CardDescription>
      </CardHeader>
      <CardContent>
        {!coolify ? (
          <SkeletonLines lines={4} />
        ) : apps.length ? (
          <ul className="divide-y divide-border/70">
            {apps.map((app) => (
              <AppRow key={app.id} app={app} />
            ))}
          </ul>
        ) : (
          <PanelMessage
            tone={coolify.status === 'error' ? 'problem' : 'note'}
            message={coolify.status === 'ready' ? 'Coolify returned no applications.' : (coolify.message ?? 'Coolify is not answering.')}
          />
        )}
      </CardContent>
    </Card>
  );
};
