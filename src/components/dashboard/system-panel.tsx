import { Server } from 'lucide-react';

import type { CardProps } from '@/cards/types';
import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatBytes, formatDuration, formatNumber } from '@/lib/format';

export const SystemPanel = ({ data: system }: CardProps<'server'>): React.JSX.Element => (
  <Card className="dashboard-tile" data-status={system?.status}>
    <CardHeader>
      <CardTitle><Server aria-hidden="true" />Server</CardTitle>
      <CardDescription>{system && `${system.hostname} · ${system.platform}/${system.arch}`}</CardDescription>
    </CardHeader>
    <CardContent>
      {!system || system.status === 'error' ? (
        <PanelMessage message={system ? system.message ?? 'Metrics unavailable.' : 'Loading metrics…'} />
      ) : (
        <>
          <div className="grid grid-cols-3 border-b py-4 font-mono text-xs">
            <div>
              <p className="text-muted-foreground">CPU</p>
              <strong className="text-base">{system.cpuCount} cores</strong>
            </div>
            <div className="border-l pl-3">
              <p className="text-muted-foreground">TEMP</p>
              <strong className="text-base">{system.temperatureCelsius == null ? 'n/a' : `${system.temperatureCelsius.toFixed(1)}°C`}</strong>
            </div>
            <div className="border-l pl-3">
              <p className="text-muted-foreground">UPTIME</p>
              <strong className="text-base">{formatDuration(system.uptimeSeconds)}</strong>
            </div>
            <p className="col-span-full mt-2 truncate border-0 text-muted-foreground" title={system.cpuModel}>{system.cpuModel}</p>
          </div>
          {[system.memory, system.disk].map((metric, index) => metric ? (
            <div key={index} className="pt-4">
              <div className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold">
                {index ? `Disk ${system.disk?.mount}` : 'Memory'}
                <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">
                  {formatBytes(metric.used)} / {formatBytes(metric.total)}
                </span>
                <span className="font-mono">{metric.usedPercent}%</span>
              </div>
              <Progress value={metric.usedPercent} />
            </div>
          ) : <PanelMessage key={index} message="Disk metrics unavailable" />)}
          <div className="mt-5 flex flex-wrap justify-between gap-2 border-t py-4 font-mono text-xs">
            <span className="text-muted-foreground">LOAD</span>
            {system.loadAverage.map((load, index) => (
              <span key={index}>
                <span className="text-muted-foreground">{[1, 5, 15][index]}m </span>
                {formatNumber(load, 2)}
              </span>
            ))}
          </div>
        </>
      )}
    </CardContent>
  </Card>
);
