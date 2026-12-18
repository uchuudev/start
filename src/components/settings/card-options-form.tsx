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
      className="space-y-3 border-l-2 border-primary/50 bg-muted/40 py-2.5 pl-3 pr-2.5"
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
          <div key={name} className="space-y-1">
            <label htmlFor={inputId} className="label block">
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
              <p id={noteId} className={error ? 'text-[11px] leading-snug text-down' : 'text-[11px] leading-snug text-muted-foreground'} role={error ? 'alert' : undefined}>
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
