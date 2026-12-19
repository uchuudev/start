import { Badge } from '@/components/ui/badge';

type PanelMessageProps = {
  message?: string;
  /** `info` for loading and empty states, `warn` (the default) and `error` for problems. */
  tone?: 'info' | 'warn' | 'error';
};

const tags = {
  info: { variant: 'secondary', text: ' .. ' },
  warn: { variant: 'warn', text: 'WARN' },
  error: { variant: 'destructive', text: 'FAIL' }
} as const;

/** One log line for a card's empty, loading or error state. */
export const PanelMessage = ({ message, tone = 'warn' }: PanelMessageProps): React.JSX.Element | null => {
  if (!message) {
    return null;
  }

  return (
    <div className="flex items-start gap-[1ch] text-sm text-muted-foreground">
      <Badge variant={tags[tone].variant} aria-hidden="true">
        {tags[tone].text}
      </Badge>
      <p className="min-w-0 break-words">{message}</p>
    </div>
  );
};
