import { useEffect, useState } from 'react';

/**
 * The phosphor colour of the dark theme: a look, not a setting. It lives in its own localStorage
 * key on this device and never touches the stored theme (`start:theme` stays system/light/dark).
 */
export const phosphors = ['green', 'amber'] as const;
export type Phosphor = (typeof phosphors)[number];

export const phosphorStorageKey = 'start:phosphor';

const isPhosphor = (value: unknown): value is Phosphor => phosphors.some((phosphor) => phosphor === value);

export const loadPhosphor = (): Phosphor => {
  try {
    const stored = window.localStorage.getItem(phosphorStorageKey);
    return isPhosphor(stored) ? stored : 'green';
  } catch {
    return 'green';
  }
};

/** The phosphor of this device, applied to `<html data-phosphor>`. */
export const usePhosphor = (): [Phosphor, (phosphor: Phosphor) => void] => {
  const [phosphor, setPhosphor] = useState<Phosphor>(loadPhosphor);

  useEffect(() => {
    document.documentElement.dataset.phosphor = phosphor;
    try {
      window.localStorage.setItem(phosphorStorageKey, phosphor);
    } catch {
      // Private mode or blocked storage: the choice just will not persist.
    }
  }, [phosphor]);

  return [phosphor, setPhosphor];
};
