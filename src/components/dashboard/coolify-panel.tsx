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

const AppRow = ({ app }: { app: CoolifyApp }): React.JSX.Element => {
  const subtitle = [app.kind === 'service' ? 'service' : app.branch, app.url ? new URL(app.url).host : 'No public URL']
    .filter(Boolean)
    .join(' · ');
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{app.name}</p>
        <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="flex items-center justify-between gap-3" data-state={app.state}>
      {app.url ? (
        <a href={app.url} className="min-w-0 flex-1 hover:text-primary hover:underline" target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <div className="min-w-0 flex-1">{content}</div>
      )}
      <div className="flex max-w-1/2 items-center">
        <Badge variant={stateVariant[app.state]} title={app.health ? `${app.status} (${app.health})` : app.status}>
          {app.health && app.health !== 'healthy' ? `${app.status} · ${app.health}` : app.status}
        </Badge>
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
    <Card>
      <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
        <CardTitle>Coolify</CardTitle>
        <CardDescription>{summary(apps)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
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
