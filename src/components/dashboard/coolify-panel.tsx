import { Box, ExternalLink, Layers, ServerCog } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CardProps } from '@/cards/types';
import type { CoolifyApp } from '@/types/dashboard';

type CoolifyPanelProps = CardProps<'coolify'>;

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const Icon = app.kind === 'service' ? ServerCog : Box;
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : 'No public URL']
    .filter(Boolean)
    .join(' · ');
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{app.name}</p>
        <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="flex items-center justify-between gap-2 py-2" data-state={app.state}>
      {app.url ? (
        <a href={app.url} className="min-w-0 flex-1 hover:underline" target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <div className="min-w-0 flex-1">{content}</div>
      )}
      <div className="flex shrink-0 items-center gap-2">
        <span className="flex items-center gap-2 font-mono text-xs text-[var(--status)]"
          title={[app.status, app.health].filter(Boolean).join(' · ')}>
          <span className="size-1.5 rounded-full bg-current" />
          {app.state === 'degraded' && app.health === 'unhealthy' ? app.health : app.status}
        </span>
        {app.url ? <ExternalLink className="size-3 text-muted-foreground" aria-hidden="true" /> : <span className="w-3" />}
      </div>
    </div>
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
    <Card className="dashboard-tile" data-status={coolify?.status}>
      <CardHeader>
        <CardTitle><Layers aria-hidden="true" />Coolify</CardTitle>
        <CardDescription>{summary(apps)}</CardDescription>
      </CardHeader>
      <CardContent className="divide-y">
        {apps.map((app) => <AppRow key={app.id} app={app} />)}
        {!apps.length && (
          <PanelMessage message={coolify ? coolify.message ?? 'No applications.' : 'Loading applications…'} />
        )}
      </CardContent>
    </Card>
  );
};
