import { useEffect, useMemo, useState } from 'react';

import { crossOptionError, fromOptionDraft, optionFieldEntries, toOptionDraft, type OptionDraft, type OptionField } from '@/settings';
import type { CardId } from '@/types/cards';

export type CardOptionsFormState = {
  fields: Array<{ name: string; field: OptionField; draft: OptionDraft; error: string | null }>;
  setDraft: (name: string, draft: OptionDraft) => void;
  /** True when a draft differs from what is saved. */
  dirty: boolean;
  /** True when the settings store any option for this card (so "Use defaults" does something). */
  customised: boolean;
  /** Validates and saves; only fields that differ from the default are stored. */
  submit: () => Promise<void>;
  /** Forgets the stored options, so the card uses its defaults (from env where it reads env). */
  useDefaults: () => Promise<void>;
};

/** Option values are JSON (numbers, strings, lists, clocks built with the same key order). */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * State of one card's options form: a text draft per field, validated on save with the same rules
 * as the server (`src/settings/option-fields.ts`).
 */
export const useCardOptionsForm = ({
  id,
  stored,
  defaults,
  onSave
}: {
  id: CardId;
  stored: Record<string, unknown>;
  defaults: Record<string, unknown>;
  /** Saves the card's options (`undefined`: back to defaults). Resolves to whether it worked. */
  onSave: (options: Record<string, unknown> | undefined) => Promise<boolean>;
}): CardOptionsFormState => {
  const entries = useMemo(() => optionFieldEntries(id), [id]);
  // What is saved, as drafts. Compared by value: `stored` and `defaults` are new objects on every render.
  const initial: Record<string, OptionDraft> = Object.fromEntries(
    entries.map(([name, field]) => [name, toOptionDraft(field, Object.hasOwn(stored, name) ? stored[name] : defaults[name])])
  );
  const initialKey = JSON.stringify(initial);
  const [drafts, setDrafts] = useState<Record<string, OptionDraft>>(initial);
  const [savedKey, setSavedKey] = useState(initialKey);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const dirty = entries.some(([name]) => !same(drafts[name], initial[name]));

  // Follow saved changes (from this or another device) unless the user is editing.
  useEffect(() => {
    if (initialKey !== savedKey) {
      setSavedKey(initialKey);
      if (!dirty) {
        setDrafts(JSON.parse(initialKey) as Record<string, OptionDraft>);
      }
    }
  }, [initialKey, savedKey, dirty]);

  const validate = (): { ok: boolean; values: Record<string, unknown>; normalized: Record<string, OptionDraft> } => {
    const values: Record<string, unknown> = {};
    const effective: Record<string, unknown> = { ...defaults };
    const normalized: Record<string, OptionDraft> = {};
    const nextErrors: Record<string, string | null> = {};
    for (const [name, field] of entries) {
      const result = fromOptionDraft(field, drafts[name] ?? '');
      nextErrors[name] = result.ok ? null : result.error;
      if (result.ok) {
        effective[name] = result.value;
        normalized[name] = toOptionDraft(field, result.value);
        if (!same(result.value, defaults[name])) {
          values[name] = result.value;
        }
      }
    }
    // Rules between fields (the currency base must not be compared with itself), once each field is valid.
    const cross = Object.values(nextErrors).every((error) => error === null) ? crossOptionError(id, effective) : null;
    if (cross) {
      const label = entries.find(([name]) => name === cross.name)?.[1].label ?? cross.name;
      nextErrors[cross.name] = cross.message(label);
    }
    setErrors(nextErrors);
    return { ok: Object.values(nextErrors).every((error) => error === null), values, normalized };
  };

  return {
    fields: entries.map(([name, field]) => ({ name, field, draft: drafts[name] ?? '', error: errors[name] ?? null })),
    setDraft: (name, draft) => {
      setDrafts((current) => ({ ...current, [name]: draft }));
      setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
    },
    dirty,
    customised: Object.keys(stored).length > 0,
    submit: async () => {
      const { ok, values, normalized } = validate();
      if (ok && (await onSave(Object.keys(values).length ? values : undefined))) {
        // Show what was saved (trimmed, upper-cased codes).
        setDrafts(normalized);
      }
    },
    useDefaults: async () => {
      setErrors({});
      if (await onSave(undefined)) {
        setDrafts(Object.fromEntries(entries.map(([name, field]) => [name, toOptionDraft(field, defaults[name])])));
      }
    }
  };
};
