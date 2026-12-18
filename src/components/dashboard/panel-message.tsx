import { CircleAlert, Leaf } from 'lucide-react';

import { cn } from '@/lib/utils';

type PanelMessageProps = {
  message?: string;
  /** `notice` for errors and missing configuration (default), `calm` for "nothing to show". */
  tone?: 'notice' | 'calm';
};

export const PanelMessage = ({ message, tone = 'notice' }: PanelMessageProps): React.JSX.Element | null => {
  if (!message) {
    return null;
  }

  const Icon = tone === 'calm' ? Leaf : CircleAlert;

  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-2xl p-3.5 text-sm font-medium',
        tone === 'calm' ? 'bg-mint-soft text-mint-ink' : 'bg-peach-soft text-peach-ink'
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
};
