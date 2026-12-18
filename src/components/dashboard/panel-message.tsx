import { Info } from 'lucide-react';

type PanelMessageProps = {
  message?: string;
};

export const PanelMessage = ({ message }: PanelMessageProps): React.JSX.Element | null => {
  if (!message) {
    return null;
  }

  return (
    <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
};
