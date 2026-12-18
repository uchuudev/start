import { useId } from 'react';

import { Button } from '@/components/ui/button';
import type { CardId } from '@/types/cards';

import { OptionInput } from './option-input';
import { useCardOptionsForm } from './use-card-options-form';

export type CardOptionsFormProps = {
  id: CardId;
  title: string;
  /** Options the settings store for this card. */
  stored: Record<string, unknown>;
  /** The card's defaults (from `/api/cards`). */
  defaults: Record<string, unknown>;
  disabled?: boolean;
  onSave: (options: Record<string, unknown> | undefined) => Promise<boolean>;
};

/** The options of one card, one input per field, with Save and "Use defaults". */
export const CardOptionsForm = ({ id, title, stored, defaults, disabled, onSave }: CardOptionsFormProps): React.JSX.Element => {
  const form = useCardOptionsForm({ id, stored, defaults, onSave });
  const baseId = useId();

  return (
    <form
      className="space-y-4 rounded-lg bg-muted/70 p-3.5"
      aria-label={`${title} options`}
      // Our own validation messages (same rules as the server) replace the browser's.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      {form.fields.map(({ name, field, draft, error }) => {
        const inputId = `${baseId}-${name}`;
        const noteId = `${inputId}-note`;
        const note = error ?? field.help;
        return (
          <div key={name} className="space-y-1.5">
            <label htmlFor={inputId} className="block text-[0.8125rem] font-medium">
              {field.label}
            </label>
            <OptionInput
              id={inputId}
              field={field}
              draft={draft}
              invalid={error !== null}
              describedBy={note ? noteId : undefined}
              disabled={disabled}
              onChange={(next) => form.setDraft(name, next)}
            />
            {note ? (
              <p id={noteId} className={error ? 'text-xs leading-4 text-destructive' : 'text-xs leading-4 text-muted-foreground'} role={error ? 'alert' : undefined}>
                {note}
              </p>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1.5">
        <Button type="submit" size="sm" disabled={disabled || !form.dirty}>
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={disabled || !form.customised} onClick={() => void form.useDefaults()}>
          Use defaults
        </Button>
      </div>
    </form>
  );
};
