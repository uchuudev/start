import { useState } from 'react';
import { ExternalLink, ServerCog } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-background">
      {app.faviconUrl && !failed ? (
        <img className="h-5 w-5" src={app.faviconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <ServerCog className="h-4 w-4" aria-hidden="true" />
      )}
    </div>
  );
};

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : 'No public URL']
    .filter(Boolean)
    .join(' · ');
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <AppIcon app={app} />
      <div className="min-w-0">
        <p className="truncate text-sm font-bold">{app.name}</p>
        <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0" data-state={app.state}>
      {app.url ? (
        <a href={app.url} className="min-w-0 flex-1 hover:underline" target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <div className="min-w-0 flex-1">{content}</div>
      )}
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant={stateVariant[app.state]} title={app.health ? `${app.status} (${app.health})` : app.status}>
          {app.health && app.health !== 'healthy' ? `${app.status} · ${app.health}` : app.status}
        </Badge>
        {app.url ? <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : null}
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
    <Card className="dashboard-tile">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Coolify <span lang="ja">稼働状況</span></CardTitle>
            <CardDescription>{summary(apps)}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {apps.map((app) => (
          <AppRow key={app.id} app={app} />
        ))}
        {!apps.length ? (
          <PanelMessage
            message={
              coolify?.status === 'ready' ? 'Coolify returned no applications.' : (coolify?.message ?? 'Loading Coolify applications…')
            }
          />
        ) : null}
      </CardContent>
    </Card>
  );
};
