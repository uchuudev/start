import { useEffect, useId, useRef, useState } from 'react';
import { Download, Monitor, Moon, RotateCcw, Settings2, Sun, Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  cardIds,
  cardLabels,
  defaultSettings,
  parseSettings,
  settingsFileName,
  type CardId,
  type Settings,
  type Theme
} from '@/lib/settings';
import { cn } from '@/lib/utils';

type SettingsPanelProps = {
  settings: Settings;
  onChange: (update: Settings | ((current: Settings) => Settings)) => void;
  /** Cards whose server-side config is missing, shown with a hint. */
  unconfigured: ReadonlySet<CardId>;
};

const themeOptions: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon }
];

const exportSettings = (settings: Settings): void => {
  const blob = new Blob([`${JSON.stringify(settings, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = settingsFileName();
  link.click();
  URL.revokeObjectURL(url);
};

export const SettingsPanel = ({ settings, onChange, unconfigured }: SettingsPanelProps): React.JSX.Element => {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    const onPointer = (event: PointerEvent): void => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const toggleCard = (id: CardId): void =>
    onChange((current) => ({
      ...current,
      hiddenCards: current.hiddenCards.includes(id) ? current.hiddenCards.filter((card) => card !== id) : [...current.hiddenCards, id]
    }));

  const importSettings = async (file: File | undefined): Promise<void> => {
    if (!file) {
      return;
    }

    try {
      onChange(parseSettings(JSON.parse(await file.text())));
      setNotice('Settings imported.');
    } catch {
      setNotice('That file is not valid settings JSON.');
    } finally {
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  };

  return (
    <div ref={panelRef} className="relative">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="bg-card/95 panel-shadow"
        aria-label="Settings"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((current) => !current);
          setNotice(null);
        }}
      >
        <Settings2 className="h-4 w-4" aria-hidden="true" />
      </Button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Settings"
          className="absolute right-0 top-11 w-[min(20rem,calc(100vw-2rem))] space-y-4 rounded-lg border bg-card p-4 text-card-foreground panel-shadow"
        >
          <section className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase text-muted-foreground">Theme</h2>
            <div className="grid grid-cols-3 gap-1 rounded-md border bg-muted/40 p-1" role="radiogroup" aria-label="Theme">
              {themeOptions.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === value}
                  onClick={() => onChange((current) => ({ ...current, theme: value }))}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-semibold transition-colors',
                    settings.theme === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase text-muted-foreground">Cards</h2>
            <ul className="space-y-1">
              {cardIds.map((id) => (
                <li key={id}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded px-1 py-1 text-sm hover:bg-muted/50">
                    <span>
                      {cardLabels[id]}
                      {unconfigured.has(id) ? <span className="ml-2 text-xs text-muted-foreground">not configured</span> : null}
                    </span>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--primary)]"
                      checked={!settings.hiddenCards.includes(id)}
                      onChange={() => toggleCard(id)}
                    />
                  </label>
                </li>
              ))}
            </ul>
            <label className="flex cursor-pointer items-center justify-between gap-3 border-t px-1 pt-2 text-sm">
              <span>Hide cards that are not configured</span>
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={settings.hideUnconfigured}
                onChange={(event) => onChange((current) => ({ ...current, hideUnconfigured: event.target.checked }))}
              />
            </label>
          </section>

          <section className="space-y-2">
            <h2 className="font-mono text-xs font-semibold uppercase text-muted-foreground">Backup</h2>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => exportSettings(settings)}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange(defaultSettings);
                  setNotice('Settings reset.');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-label="Import settings file"
                onChange={(event) => void importSettings(event.target.files?.[0])}
              />
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {notice ?? 'Settings live in this browser. Clocks can be edited in the exported JSON.'}
            </p>
          </section>
        </div>
      ) : null}
    </div>
  );
};
