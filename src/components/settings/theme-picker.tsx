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
  <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5" role="radiogroup" aria-label="Theme">
    {themeOptions.map(({ value: option, label, icon: Icon }) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={value === option}
        onClick={() => onChange(option)}
        className={cn(
          'flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-medium transition-colors duration-150',
          value === option ? 'bg-popover text-foreground shadow-[0_1px_2px_oklch(0_0_0/0.12)]' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </button>
    ))}
  </div>
);
