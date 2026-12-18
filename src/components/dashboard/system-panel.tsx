import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { SkeletonLines } from '@/components/ui/skeleton';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type SystemPanelProps = CardProps<'server'>;

/** Blue while there is room; amber and red only when a resource is nearly full. */
const usageTone = (percent: number): 'accent' | 'warn' | 'critical' => (percent >= 95 ? 'critical' : percent >= 85 ? 'warn' : 'accent');

const Figure = ({ label, value, unit }: { label: string; value: string; unit?: string }): React.JSX.Element => (
  <div className="min-w-0">
    <dt className="eyebrow truncate">{label}</dt>
    <dd className="numeric mt-1 whitespace-nowrap text-2xl font-light leading-none tracking-[-0.02em]">
      {value}
      {unit ? <span className="ml-0.5 text-sm font-normal tracking-normal text-muted-foreground">{unit}</span> : null}
    </dd>
  </div>
);

const Meter = ({ label, percent, detail }: { label: string; percent: number; detail: string }): React.JSX.Element => (
  <div>
    <div className="mb-2 flex items-baseline justify-between gap-4 text-[0.8125rem]">
      <span className="font-medium">{label}</span>
      <span className="numeric min-w-0 truncate text-muted-foreground">
        {detail}
        <span className="ml-2 font-medium text-foreground">{formatNumber(percent)}%</span>
      </span>
    </div>
    <Progress value={percent} tone={usageTone(percent)} aria-hidden="true" />
  </div>
);

export const SystemPanel = ({ data: system }: SystemPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <CardHeader>
      <CardTitle>Server</CardTitle>
      <CardDescription>{system ? `${system.hostname} · ${system.platform}/${system.arch}` : 'Local host'}</CardDescription>
    </CardHeader>
    <CardContent>
      {!system ? (
        <SkeletonLines lines={4} />
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-x-4">
            <Figure label="Load" value={formatNumber(system.loadAverage[0] ?? 0, 2)} />
            <Figure
              label="Temperature"
              value={system.temperatureCelsius == null ? '–' : system.temperatureCelsius.toFixed(0)}
              unit={system.temperatureCelsius == null ? undefined : '°C'}
            />
            <Figure label="Uptime" value={formatDuration(system.uptimeSeconds)} />
          </dl>

          <div className="mt-7 space-y-5">
            <Meter
              label="Memory"
              percent={system.memory.usedPercent}
              detail={`${formatBytes(system.memory.used)} of ${formatBytes(system.memory.total)}`}
            />
            {system.disk ? (
              <Meter
                label="Disk"
                percent={system.disk.usedPercent}
                detail={`${formatBytes(system.disk.used)} of ${formatBytes(system.disk.total)}`}
              />
            ) : (
              <p className="text-[0.8125rem] text-muted-foreground">Disk metrics unavailable</p>
            )}
          </div>

          <p className="numeric mt-6 truncate text-[0.8125rem] text-muted-foreground" title={system.cpuModel}>
            {system.cpuCount} cores · load {system.loadAverage.map((load) => formatNumber(load, 2)).join(' / ')}
          </p>
          {system.status === 'error' && system.message ? (
            <p className="mt-2 text-[0.8125rem] text-warning">{system.message}</p>
          ) : null}
        </>
      )}
    </CardContent>
  </Card>
);
