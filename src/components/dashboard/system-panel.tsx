import { Cpu, HardDrive, MemoryStick, Server, Thermometer, type LucideIcon } from 'lucide-react';

import { PanelHeader } from '@/components/dashboard/panel-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress, type ProgressTone } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type SystemPanelProps = CardProps<'server'>;

/** Sky while there is room, peach when it is getting full, rose when nearly full. */
const meterTone = (percent: number): ProgressTone => (percent >= 90 ? 'rose' : percent >= 75 ? 'peach' : 'sky');

const Stat = ({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: string; note: string }): React.JSX.Element => (
  <div className="min-w-0 rounded-3xl bg-muted p-4">
    <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </div>
    <p className="mt-1.5 text-2xl font-extrabold">{value}</p>
    <p className="truncate text-xs font-medium text-muted-foreground" title={note}>
      {note}
    </p>
  </div>
);

const Meter = ({ icon: Icon, label, percent, note }: { icon: LucideIcon; label: string; percent: number; note: string }): React.JSX.Element => (
  <div>
    <div className="flex items-baseline justify-between gap-4">
      <div className="flex items-center gap-2 text-sm font-bold">
        <Icon className="h-4 w-4 self-center text-muted-foreground" aria-hidden="true" />
        {label}
      </div>
      <span className="text-sm font-extrabold tabular-nums">{percent}%</span>
    </div>
    <Progress className="mt-2" value={percent} tone={meterTone(percent)} aria-label={`${label} used`} />
    <p className="mt-1.5 text-xs font-medium text-muted-foreground">{note}</p>
  </div>
);

export const SystemPanel = ({ data: system }: SystemPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <PanelHeader
      icon={Server}
      tone="sky"
      title="Server"
      description={system ? system.hostname : 'Local host'}
      aside={system ? <Badge variant="outline">{`${system.platform}/${system.arch}`}</Badge> : null}
    />
    {system ? (
      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Stat icon={Cpu} label="CPU" value={`${system.cpuCount} cores`} note={system.cpuModel} />
          <Stat
            icon={Thermometer}
            label="Thermal"
            value={system.temperatureCelsius == null ? 'n/a' : `${system.temperatureCelsius.toFixed(1)}°C`}
            note={`Uptime ${formatDuration(system.uptimeSeconds)}`}
          />
        </div>

        <Meter
          icon={MemoryStick}
          label="Memory"
          percent={system.memory.usedPercent}
          note={`${formatBytes(system.memory.used)} of ${formatBytes(system.memory.total)}`}
        />
        <Meter
          icon={HardDrive}
          label="Disk"
          percent={system.disk?.usedPercent ?? 0}
          note={
            system.disk
              ? `${formatBytes(system.disk.used)} of ${formatBytes(system.disk.total)} on ${system.disk.mount}`
              : 'Disk metrics unavailable'
          }
        />

        <div>
          <p className="text-sm font-bold">Load</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {system.loadAverage.map((load, index) => (
              <div key={index} className="rounded-2xl bg-sky-soft px-2 py-2">
                <p className="text-lg font-extrabold tabular-nums leading-tight text-sky-ink">{formatNumber(load, 2)}</p>
                <p className="text-xs font-medium text-foreground/70">{[1, 5, 15][index]} min</p>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    ) : (
      <CardContent className="space-y-4" aria-busy="true" aria-label="Loading server">
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </div>
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-14" />
      </CardContent>
    )}
  </Card>
);
