import { useEffect, useState } from 'react';

import { loadTheme, resolveTheme, saveTheme, type Theme } from '@/lib/theme';

const darkQuery = '(prefers-color-scheme: dark)';

/** The theme of this device (localStorage), applied to `<html>`. */
export const useTheme = (): [Theme, (theme: Theme) => void] => {
  const [theme, setTheme] = useState<Theme>(loadTheme);

  useEffect(() => {
    saveTheme(theme);
    const media = window.matchMedia(darkQuery);
    const apply = (): void => {
      const resolved = resolveTheme(theme, media.matches);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      document.documentElement.style.colorScheme = resolved;
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  return [theme, setTheme];
};
