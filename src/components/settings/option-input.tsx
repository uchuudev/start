import { Plus, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { OptionDraft, OptionField } from '@/settings';
import type { Clock } from '@/types/cards';

export type OptionInputProps = {
  /** Id of the input, for its `<label>`. */
  id: string;
  /** Id of the text that names a group of inputs. */
  labelId: string;
  field: OptionField;
  draft: OptionDraft;
  onChange: (draft: OptionDraft) => void;
  /** Validation message, shown by the form; marks the input invalid. */
  invalid: boolean;
  /** Id of the element that describes the input (help or error text). */
  describedBy?: string;
  disabled?: boolean;
};

const inputClass =
  'w-full rounded-md border bg-background px-2 py-1.5 text-base outline-none pointer-fine:text-sm pointer-coarse:min-h-11 focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive disabled:opacity-60';

/** Clock rows: label + time zone, with add and remove. */
const ClockListInput = ({ id, labelId, field, draft, onChange, invalid, describedBy, disabled }: OptionInputProps & { draft: Clock[] }): React.JSX.Element => {
  const max = field.kind === 'clockList' ? field.max : 0;
  const setRow = (index: number, change: Partial<Clock>): void =>
    onChange(draft.map((clock, row) => (row === index ? { ...clock, ...change } : clock)));

  return (
    <div className="space-y-1.5" id={id} role="group" aria-labelledby={labelId} aria-describedby={describedBy}>
      {draft.map((clock, index) => (
        <div key={index} className="flex gap-1.5">
          <input
            className={cn(inputClass, 'w-24 shrink-0')}
            value={clock.label}
            placeholder="Label"
            aria-label={`Clock ${index + 1} label`}
            aria-invalid={invalid}
            disabled={disabled}
            onChange={(event) => setRow(index, { label: event.target.value })}
          />
          <input
            className={cn(inputClass, 'min-w-0 flex-1')}
            value={clock.timeZone}
            placeholder="Europe/London"
            aria-label={`Clock ${index + 1} time zone`}
            aria-invalid={invalid}
            disabled={disabled}
            spellCheck={false}
            onChange={(event) => setRow(index, { timeZone: event.target.value })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 pointer-coarse:h-11 pointer-coarse:w-11"
            aria-label={`Remove clock ${index + 1}`}
            disabled={disabled || draft.length <= 1}
            onClick={() => onChange(draft.filter((_, row) => row !== index))}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="pointer-coarse:h-11"
        disabled={disabled || draft.length >= max}
        onClick={() => onChange([...draft, { label: '', timeZone: '' }])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Add clock
      </Button>
    </div>
  );
};

/** The input for one option field, chosen by its kind. Holds no state: the form owns the draft. */
export const OptionInput = (props: OptionInputProps): React.JSX.Element => {
  const { id, field, draft, onChange, invalid, describedBy, disabled } = props;

  if (Array.isArray(draft)) {
    return <ClockListInput {...props} draft={draft} />;
  }

  const common = {
    id,
    value: draft,
    disabled,
    'aria-invalid': invalid,
    'aria-describedby': describedBy,
    className: inputClass
  };

  switch (field.kind) {
    case 'integer':
      return (
        <input {...common} type="number" inputMode="numeric" min={field.min} max={field.max} step={1} onChange={(event) => onChange(event.target.value)} />
      );
    case 'currency':
      return (
        <input
          {...common}
          maxLength={3}
          autoCapitalize="characters"
          spellCheck={false}
          className={cn(inputClass, 'w-24 uppercase')}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case 'currencyList':
      return <input {...common} spellCheck={false} className={cn(inputClass, 'uppercase')} onChange={(event) => onChange(event.target.value)} />;
    case 'textList':
    case 'clockList':
      return <textarea {...common} rows={3} spellCheck={false} onChange={(event) => onChange(event.target.value)} />;
  }
};
