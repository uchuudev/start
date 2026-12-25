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

/** A field the user changed, and the saved value (as JSON) they changed it from. */
type Edit = { draft: OptionDraft; from: string };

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
  const outdated = Object.keys(edits).filter((name) => edits[name]?.from !== JSON.stringify(saved[name]));
  if (outdated.length) {
    setEdits(Object.fromEntries(Object.entries(edits).filter(([name]) => !outdated.includes(name))));
    setErrors({});
  }

  const drafts: Record<string, OptionDraft> = { ...saved };
  for (const [name, edit] of Object.entries(edits)) {
    if (!outdated.includes(name)) {
      drafts[name] = edit.draft;
    }
  }
  const edited = entries.map(([name]) => name).filter((name) => !same(drafts[name], saved[name]));

  const validate = (): { ok: boolean; values: Record<string, unknown> } => {
    const values: Record<string, unknown> = { ...defaults };
    const nextErrors: Record<string, string | null> = {};
    for (const [name, field] of entries) {
      const result = fromOptionDraft(field, drafts[name] ?? '');
      nextErrors[name] = result.ok ? null : result.error;
      if (result.ok) {
        values[name] = result.value;
      }
    }
    // Rules between fields (the currency base must not be compared with itself), once each field is valid.
    const cross = Object.values(nextErrors).every((error) => error === null) ? crossOptionError(id, values) : null;
    if (cross) {
      const label = entries.find(([name]) => name === cross.name)?.[1].label ?? cross.name;
      nextErrors[cross.name] = cross.message(label);
    }
    setErrors(nextErrors);
    return { ok: Object.values(nextErrors).every((error) => error === null), values };
  };

  /** Drops the edits that were just saved, but not what was typed meanwhile. */
  const forget = (done: Record<string, Edit>): void =>
    setEdits((current) => Object.fromEntries(Object.entries(current).filter(([name, edit]) => edit !== done[name])));

  return {
    fields: entries.map(([name, field]) => ({ name, field, draft: drafts[name] ?? '', error: errors[name] ?? null })),
    setDraft: (name, draft) => {
      setEdits((current) => ({ ...current, [name]: { draft, from: JSON.stringify(saved[name]) } }));
      setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
    },
    dirty: edited.length > 0,
    customised: Object.keys(stored).length > 0,
    submit: async () => {
      const { ok, values } = validate();
      if (!ok) {
        return;
      }
      const worked = await onSave((current) => {
        const next = { ...current };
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
        forget(edits);
      }
    },
    useDefaults: async () => {
      setErrors({});
      if (await onSave(() => undefined)) {
        forget(edits);
      }
    }
  };
};
