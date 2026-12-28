import { useMemo, useState } from 'react';

import { crossOptionError, fromOptionDraft, optionFieldEntries, toOptionDraft, type OptionDraft, type OptionField } from '@/settings';
import type { CardId } from '@/types/cards';

export type CardOptionsFormState = {
  fields: Array<{ name: string; field: OptionField; draft: OptionDraft; error: string | null }>;
  setDraft: (name: string, draft: OptionDraft) => void;
  /** True when a draft differs from what is saved. */
  dirty: boolean;
  /** True when the settings store any option for this card (so "Use defaults" does something). */
  customised: boolean;
  /** Validates and saves the edited fields; one set to its default is no longer stored. */
  submit: () => Promise<void>;
  /** Forgets the stored options, so the card uses its defaults (from env where it reads env). */
  useDefaults: () => Promise<void>;
};

/**
 * Saves a change of the card's options, given as a function of the newest stored ones (`undefined`: back to defaults).
 * Resolves to whether it worked.
 */
export type SaveCardOptions = (change: (stored: Record<string, unknown>) => Record<string, unknown> | undefined) => Promise<boolean>;

/**
 * A field the user changed, and the saved value (as JSON) they changed it from.
 * `sent` is the draft a save was last started with, and what it shows once saved (as JSON).
 */
type Edit = { draft: OptionDraft; from: string; sent?: { draft: OptionDraft; result: string } };

/** Option values are JSON (numbers, strings, lists, clocks built with the same key order). */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * State of one card's options form: a text draft per field, validated on save with the same rules
 * as the server (`src/settings/option-fields.ts`). Only edits are kept: every other field shows what
 * is saved, and an edit is dropped when the saved value it was made from changes (a reset, an import
 * or another device), so old values can never be saved back.
 */
export const useCardOptionsForm = ({
  id,
  stored,
  defaults,
  onSave
}: {
  id: CardId;
  /** The options the server has confirmed. */
  stored: Record<string, unknown>;
  defaults: Record<string, unknown>;
  onSave: SaveCardOptions;
}): CardOptionsFormState => {
  const entries = useMemo(() => optionFieldEntries(id), [id]);
  const saved: Record<string, OptionDraft> = Object.fromEntries(
    entries.map(([name, field]) => [name, toOptionDraft(field, Object.hasOwn(stored, name) ? stored[name] : defaults[name])])
  );
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  // Removed for good during rendering, not just ignored: the old saved value may come back later.
  // What was typed during this form's own save stays, as an edit of the value that save stored.
  const current: Record<string, Edit> = {};
  for (const [name, edit] of Object.entries(edits)) {
    const from = JSON.stringify(saved[name]);
    if (edit.from === from) {
      current[name] = edit;
    } else if (edit.sent?.result === from && !same(edit.draft, edit.sent.draft)) {
      current[name] = { draft: edit.draft, from };
    }
  }
  if (Object.keys(edits).some((name) => edits[name] !== current[name])) {
    setEdits(current);
    setErrors({});
  }

  const drafts: Record<string, OptionDraft> = { ...saved };
  for (const [name, edit] of Object.entries(current)) {
    drafts[name] = edit.draft;
  }
  const edited = entries.map(([name]) => name).filter((name) => !same(drafts[name], saved[name]));

  /** Checks the edited fields only: another field may hold a value from env that the form would not accept. */
  const validate = (): { ok: boolean; values: Record<string, unknown> } => {
    const values: Record<string, unknown> = {};
    const nextErrors: Record<string, string | null> = {};
    for (const [name, field] of entries.filter(([each]) => edited.includes(each))) {
      const result = fromOptionDraft(field, drafts[name] ?? '');
      nextErrors[name] = result.ok ? null : result.error;
      if (result.ok) {
        values[name] = result.value;
      }
    }
    // Rules between fields (the currency base must not be compared with itself), once each field is valid.
    const chosen = { ...stored, ...values };
    const cross = Object.values(nextErrors).every((error) => error === null) ? crossOptionError(id, { ...defaults, ...chosen }) : null;
    // A default gives way: the card leaves the new base out of the currencies nobody chose.
    if (cross && Object.hasOwn(chosen, cross.name)) {
      const label = entries.find(([name]) => name === cross.name)?.[1].label ?? cross.name;
      nextErrors[cross.name] = cross.message(label);
    }
    setErrors(nextErrors);
    return { ok: Object.values(nextErrors).every((error) => error === null), values };
  };

  /** Drops the edits that were just saved, but not what was typed meanwhile. */
  const forget = (done: Record<string, Edit>): void =>
    setEdits((all) => Object.fromEntries(Object.entries(all).filter(([name, edit]) => edit !== done[name])));

  return {
    fields: entries.map(([name, field]) => ({ name, field, draft: drafts[name] ?? '', error: errors[name] ?? null })),
    setDraft: (name, draft) => {
      setEdits((all) => ({ ...all, [name]: { draft, from: JSON.stringify(saved[name]), sent: all[name]?.sent } }));
      setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
    },
    dirty: edited.length > 0,
    customised: Object.keys(stored).length > 0,
    submit: async () => {
      const { ok, values } = validate();
      if (!ok) {
        return;
      }
      const sending = { ...current };
      for (const [name, field] of entries) {
        const edit = current[name];
        if (edit) {
          sending[name] = { ...edit, sent: { draft: edit.draft, result: JSON.stringify(toOptionDraft(field, values[name])) } };
        }
      }
      setEdits(sending);
      const worked = await onSave((latest) => {
        const next = { ...latest };
        for (const name of edited) {
          if (same(values[name], defaults[name])) {
            delete next[name];
          } else {
            next[name] = values[name];
          }
        }
        return Object.keys(next).length ? next : undefined;
      });
      if (worked) {
        forget(sending);
      }
    },
    useDefaults: async () => {
      setErrors({});
      if (await onSave(() => undefined)) {
        forget(current);
      }
    }
  };
};
