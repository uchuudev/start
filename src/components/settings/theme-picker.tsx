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
  <div className="grid grid-cols-3 gap-1 rounded-md border bg-muted/40 p-1" role="radiogroup" aria-label="Theme">
    {themeOptions.map(({ value: option, label, icon: Icon }) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={value === option}
        onClick={() => onChange(option)}
        className={cn(
          'flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-semibold transition-colors pointer-coarse:min-h-11 pointer-coarse:text-sm',
          value === option ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </button>
    ))}
  </div>
);
