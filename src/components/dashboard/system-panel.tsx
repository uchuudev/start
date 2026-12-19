import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type SystemPanelProps = CardProps<'server'>;

/** Meter colour: calm until it matters. */
const loadTone = (percent: number): string => (percent >= 90 ? 'text-fail' : percent >= 75 ? 'text-warn' : 'text-primary');

const Meter = ({ label, percent, detail }: { label: string; percent: number | null; detail: string }): React.JSX.Element => (
  <div>
    <div className="flex items-center gap-[1ch]">
      <span className="w-[5ch] shrink-0 text-muted-foreground">{label}</span>
      <Progress className={cn('flex-1', loadTone(percent ?? 0))} value={percent ?? 0} aria-label={`${label} used`} />
      <span className="w-[4ch] shrink-0 text-right font-bold tabular-nums">{percent === null ? '--' : `${Math.round(percent)}%`}</span>
    </div>
    <p className="truncate pl-[6ch] leading-5 text-muted-foreground">
      <span className="text-xs">{detail}</span>
    </p>
  </div>
);

const Row = ({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element => (
  <>
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="min-w-0 truncate">{children}</dd>
  </>
);

export const SystemPanel = ({ data: system }: SystemPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <CardHeader>
      <CardTitle command="uptime && free -h">Server</CardTitle>
      <CardDescription>{system ? `${system.hostname} · ${system.platform}/${system.arch}` : 'Local host'}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <dl className="grid grid-cols-[5ch_minmax(0,1fr)] gap-x-[1ch] gap-y-1">
        <Row label="cpu">
          {system ? (
            <>
              <span className="font-bold">{system.cpuCount} cores</span> <span className="text-muted-foreground">{system.cpuModel}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Waiting for host</span>
          )}
        </Row>
        <Row label="temp">
          <span className="font-bold">{system?.temperatureCelsius == null ? 'n/a' : `${system.temperatureCelsius.toFixed(1)}°C`}</span>
        </Row>
        <Row label="up">
          <span className="font-bold">{system ? formatDuration(system.uptimeSeconds) : '--'}</span>
        </Row>
        <Row label="load">
          {(system?.loadAverage ?? [0, 0, 0]).map((load, index) => (
            <span key={index} className="mr-[2ch] inline-block">
              <span className="font-bold tabular-nums">{system ? formatNumber(load, 2) : '--'}</span>
              <span className="ml-[0.5ch] text-xs text-muted-foreground">{[1, 5, 15][index]}m</span>
            </span>
          ))}
        </Row>
      </dl>

      <div className="space-y-2 border-t pt-3">
        <Meter
          label="mem"
          percent={system ? system.memory.usedPercent : null}
          detail={system ? `${formatBytes(system.memory.used)} / ${formatBytes(system.memory.total)}` : 'Waiting for host'}
        />
        <Meter
          label="disk"
          percent={system?.disk ? system.disk.usedPercent : null}
          detail={
            system?.disk
              ? `${formatBytes(system.disk.used)} / ${formatBytes(system.disk.total)} on ${system.disk.mount}`
              : 'Disk metrics unavailable'
          }
        />
      </div>
    </CardContent>
  </Card>
);
