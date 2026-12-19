import { usePhosphor, phosphors } from '@/lib/phosphor';
import type { Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const themeOptions: Array<{ value: Theme; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' }
];

export type ThemePickerProps = {
  value: Theme;
  onChange: (theme: Theme) => void;
};

type RadioProps = {
  checked: boolean;
  label: string;
  onSelect: () => void;
};

/** One radio drawn as `(*) label`. */
const Radio = ({ checked, label, onSelect }: RadioProps): React.JSX.Element => (
  <button
    type="button"
    role="radio"
    aria-checked={checked}
    onClick={onSelect}
    className={cn(
      'flex cursor-pointer items-center gap-[1ch] px-[0.5ch] py-1 text-sm hover:bg-foreground hover:text-background',
      checked ? 'font-bold text-foreground' : 'text-muted-foreground'
    )}
  >
    <span className={cn('whitespace-pre', checked && 'text-primary')} aria-hidden="true">
      {checked ? '(*)' : '( )'}
    </span>
    {label}
  </button>
);

/**
 * System / light / dark as radios, plus the phosphor colour of the dark theme (green or amber,
 * kept on this device by `usePhosphor`; it does not change the stored theme).
 */
export const ThemePicker = ({ value, onChange }: ThemePickerProps): React.JSX.Element => {
  const [phosphor, setPhosphor] = usePhosphor();

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-x-[2ch]" role="radiogroup" aria-label="Theme">
        {themeOptions.map((option) => (
          <Radio key={option.value} checked={value === option.value} label={option.label} onSelect={() => onChange(option.value)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-[2ch]" role="radiogroup" aria-label="Phosphor (dark theme)">
        {phosphors.map((option) => (
          <Radio
            key={option}
            checked={phosphor === option}
            label={option === 'green' ? 'Green' : 'Amber'}
            onSelect={() => setPhosphor(option)}
          />
        ))}
        <span className="text-xs text-muted-foreground">phosphor, when dark</span>
      </div>
    </div>
  );
};
