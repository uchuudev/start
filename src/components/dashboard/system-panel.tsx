import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type SystemPanelProps = CardProps<'server'>;

export const SystemPanel = ({ data: system }: SystemPanelProps): React.JSX.Element => (
  <Card>
    <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
      <CardTitle>Server</CardTitle>
      <CardDescription>{system ? `${system.hostname} · ${system.platform}/${system.arch}` : 'Local host'}</CardDescription>
    </CardHeader>
    {!system || system.status === 'error' ? (
      <PanelMessage message={system?.message ?? (system ? 'Server unavailable.' : 'Loading metrics…')} />
    ) : (
      <CardContent className="space-y-5">
        <div className="grid gap-3 grid-cols-2">
          <div className="min-w-0">
            <div className="text-sm text-muted-foreground">
              CPU
            </div>
            <p className="my-1 text-xl">{system.cpuCount} cores</p>
            <p className="truncate text-xs text-muted-foreground">{system.cpuModel ?? 'Waiting for host'}</p>
          </div>
          <div className="min-w-0">
            <div className="text-sm text-muted-foreground">
              Thermal
            </div>
            <p className="my-1 text-xl">
              {system.temperatureCelsius == null ? 'n/a' : `${system.temperatureCelsius.toFixed(1)}°C`}
            </p>
            <p className="text-xs text-muted-foreground">Uptime {formatDuration(system.uptimeSeconds)}</p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4">
            <div className="text-sm text-muted-foreground">
              Memory
            </div>
            <span className="text-sm font-semibold">{system.memory.usedPercent}%</span>
          </div>
          <Progress className="mt-2" value={system.memory.usedPercent} />
          <p className="mt-2 text-xs text-muted-foreground">
            {formatBytes(system.memory.used)} / {formatBytes(system.memory.total)}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4">
            <div className="text-sm text-muted-foreground">
              Disk
            </div>
            <span className="text-sm font-semibold">{system.disk ? `${system.disk.usedPercent}%` : '—'}</span>
          </div>
          <Progress className="mt-2" value={system.disk?.usedPercent ?? 0} />
          <p className="mt-2 text-xs text-muted-foreground">
            {system.disk
              ? `${formatBytes(system.disk.used)} / ${formatBytes(system.disk.total)} on ${system.disk.mount}`
              : 'Disk metrics unavailable'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          {system.loadAverage.map((load, index) => (
            <div key={index}>
              <p className="text-base">{formatNumber(load, 2)}</p>
              <p className="text-xs text-muted-foreground">{[1, 5, 15][index]} min</p>
            </div>
          ))}
        </div>
      </CardContent>
    )}
  </Card>
);
