import { cn } from '@/lib/utils';

type PanelMessageProps = {
  message?: string;
  /** `problem` marks an upstream failure; `note` (default) is a plain empty state. */
  tone?: 'note' | 'problem';
};

/** One quiet line for an empty or failed card: a small dot and the message, no box. */
export const PanelMessage = ({ message, tone = 'note' }: PanelMessageProps): React.JSX.Element | null => {
  if (!message) {
    return null;
  }

  return (
    <p className="flex items-baseline gap-2.5 text-sm leading-6 text-muted-foreground" data-tone={tone}>
      <span
        className={cn('h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full', tone === 'problem' ? 'bg-warning' : 'bg-faint')}
        aria-hidden="true"
      />
      <span className="min-w-0">{message}</span>
    </p>
  );
};
