import { AlertTriangle, Info } from 'lucide-react';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type PanelMessageProps = {
  message?: string;
  /** `error`: the card could not load. `info` (default): nothing to show, or a note. */
  tone?: 'info' | 'error';
};

/** One line inside a card: an empty state, a note, or the reason the card has no data. */
export const PanelMessage = ({ message, tone = 'info' }: PanelMessageProps): React.JSX.Element | null => {
  if (!message) {
    return null;
  }

  const Icon = tone === 'error' ? AlertTriangle : Info;

  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-sm border-l-2 px-2.5 py-2 text-xs leading-relaxed',
        tone === 'error' ? 'border-down bg-down/10 text-foreground' : 'border-input bg-muted/60 text-muted-foreground'
      )}
      data-tone={tone}
    >
      <Icon className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', tone === 'error' ? 'text-down' : 'text-muted-foreground')} aria-hidden="true" />
      <p className="min-w-0 break-words">{message}</p>
    </div>
  );
};

/** Placeholder rows while a card's first payload is on its way. */
export const PanelSkeleton = ({ rows = 3 }: { rows?: number }): React.JSX.Element => (
  <div className="space-y-2.5" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="flex items-center gap-3">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 flex-1" />
        <Skeleton className="h-3 w-10" />
      </div>
    ))}
  </div>
);
