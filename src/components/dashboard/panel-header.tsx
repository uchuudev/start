import type { LucideIcon } from 'lucide-react';

import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const tones = {
  sky: 'bg-sky-soft text-sky-ink',
  peach: 'bg-peach-soft text-peach-ink',
  lavender: 'bg-lavender-soft text-lavender-ink'
} as const;

export type PanelTone = keyof typeof tones;

type PanelHeaderProps = {
  icon: LucideIcon;
  tone: PanelTone;
  title: string;
  description?: React.ReactNode;
  /** Small extra on the right (a date, a count). */
  aside?: React.ReactNode;
};

/** The head of every card: a tinted icon, the title, one quiet line under it. */
export const PanelHeader = ({ icon: Icon, tone, title, description, aside }: PanelHeaderProps): React.JSX.Element => (
  <CardHeader className="flex-row items-center gap-3.5 pb-4 sm:pb-5">
    <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', tones[tone])}>
      <Icon className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
    </div>
    <div className="min-w-0 flex-1">
      <CardTitle>{title}</CardTitle>
      {description ? <CardDescription className="truncate">{description}</CardDescription> : null}
    </div>
    {aside ? <div className="shrink-0 self-start">{aside}</div> : null}
  </CardHeader>
);
