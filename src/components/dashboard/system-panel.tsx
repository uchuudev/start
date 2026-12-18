import { PanelMessage, PanelSkeleton } from '@/components/dashboard/panel-message';
import { usageTone } from '@/components/dashboard/tone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CardProps } from '@/cards/types';

type SystemPanelProps = CardProps<'server'>;

type MetricProps = {
  label: string;
  /** The headline value, e.g. "43%". */
  value: string;
  /** Meter fill, 0 to 100; `null` when the metric is unavailable. */
  percent: number | null;
  /** Text colour utility of the meter. */
  tone: string;
  detail: React.ReactNode;
};

/** One metric: label, segmented meter, value, and a line of detail under the meter. */
const Metric = ({ label, value, percent, tone, detail }: MetricProps): React.JSX.Element => (
  <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-1" data-metric={label.toLowerCase()}>
    <p className="label">{label}</p>
    <Progress value={percent ?? 0} className={tone} />
    <p className={cn('readout text-right text-sm font-medium', percent === null && 'text-muted-foreground')}>{value}</p>
    <p className="readout col-start-2 col-end-4 truncate text-[11px] text-muted-foreground">{detail}</p>
  </div>
);

export const SystemPanel = ({ data: system }: SystemPanelProps): React.JSX.Element => {
  const failed = system?.status === 'error';
  const cores = system?.cpuCount ?? 0;
  const [load1 = 0, load5 = 0, load15 = 0] = system?.loadAverage ?? [];
  const loadPercent = cores > 0 ? (load1 / cores) * 100 : 0;
  const temperature = system?.temperatureCelsius;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Server</CardTitle>
        <CardDescription data-host>
          {system && !failed ? `${system.hostname} · ${system.platform}/${system.arch}` : failed ? 'unavailable' : 'connecting…'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!system ? <PanelSkeleton rows={4} /> : null}
        {failed ? <PanelMessage tone="error" message={system.message ?? 'System metrics are unavailable.'} /> : null}
        {system && !failed ? (
          <>
            <Metric
              label="Load"
              value={formatNumber(load1, 2)}
              percent={loadPercent}
              tone={usageTone(loadPercent, 70, 100)}
              detail={`5m ${formatNumber(load5, 2)} · 15m ${formatNumber(load15, 2)} · ${cores} ${cores === 1 ? 'core' : 'cores'}`}
            />
            <Metric
              label="Mem"
              value={`${system.memory.usedPercent}%`}
              percent={system.memory.usedPercent}
              tone={usageTone(system.memory.usedPercent)}
              detail={`${formatBytes(system.memory.used)} of ${formatBytes(system.memory.total)}`}
            />
            <Metric
              label="Disk"
              value={system.disk ? `${system.disk.usedPercent}%` : 'n/a'}
              percent={system.disk?.usedPercent ?? null}
              tone={usageTone(system.disk?.usedPercent ?? 0)}
              detail={
                system.disk
                  ? `${formatBytes(system.disk.used)} of ${formatBytes(system.disk.total)} on ${system.disk.mount}`
                  : 'Disk metrics unavailable'
              }
            />
            <Metric
              label="Temp"
              value={temperature == null ? 'n/a' : `${temperature.toFixed(1)}°`}
              percent={temperature ?? null}
              tone={usageTone(temperature ?? 0, 70, 85)}
              detail={temperature == null ? 'No temperature sensor found' : 'CPU, °C'}
            />
            <dl className="mt-auto grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t pt-2.5">
              <dt className="label">Up</dt>
              <dd className="readout text-xs">{formatDuration(system.uptimeSeconds)}</dd>
              <dt className="label">CPU</dt>
              <dd className="truncate text-xs text-muted-foreground" title={system.cpuModel}>
                {system.cpuModel || 'Unknown'}
              </dd>
            </dl>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
};
