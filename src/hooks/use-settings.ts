import { useCallback, useEffect, useState } from 'react';

import { loadSettings, resolveTheme, saveSettings, type Settings } from '@/lib/settings';

const darkQuery = '(prefers-color-scheme: dark)';

export const useSettings = (): [Settings, (update: Settings | ((current: Settings) => Settings)) => void] => {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    const media = window.matchMedia(darkQuery);
    const apply = (): void => {
      const theme = resolveTheme(settings.theme, media.matches);
      document.documentElement.classList.toggle('dark', theme === 'dark');
      document.documentElement.style.colorScheme = theme;
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  const update = useCallback((next: Settings | ((current: Settings) => Settings)) => setSettings(next), []);

  return [settings, update];
};
