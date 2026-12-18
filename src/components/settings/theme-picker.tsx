import { Monitor, Moon, Sun } from 'lucide-react';

import type { Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const themeOptions: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon }
];

export type ThemePickerProps = {
  value: Theme;
  onChange: (theme: Theme) => void;
};

/** System / light / dark, as a segmented radio group. */
export const ThemePicker = ({ value, onChange }: ThemePickerProps): React.JSX.Element => (
  <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1" role="radiogroup" aria-label="Theme">
    {themeOptions.map(({ value: option, label, icon: Icon }) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={value === option}
        onClick={() => onChange(option)}
        className={cn(
          'flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-sm font-bold transition-colors',
          value === option ? 'bg-card text-sky-ink panel-shadow' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    ))}
  </div>
);
