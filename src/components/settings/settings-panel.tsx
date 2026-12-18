import { useEffect, useId, useRef, useState } from 'react';
import { Settings2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SettingsController } from '@/hooks/use-settings';
import { downloadSettings, parseSettingsFile } from '@/lib/settings-file';
import type { Theme } from '@/lib/theme';
import { defaultSettings, moveCard, setCardOptions, setCardVisible } from '@/settings';

import { BackupActions } from './backup-actions';
import { CardList } from './card-list';
import { cardListItems } from './card-list-items';
import { CardOptionsForm } from './card-options-form';
import { SettingsNotices } from './settings-notices';
import { ThemePicker } from './theme-picker';
import type { SettingsCardInfo } from './types';

export type SettingsPanelProps = {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  /** The shared settings (`useSettings`). */
  controller: SettingsController;
  /** Every card, with title, configured flag and default options (`settingsCardInfos`). */
  cards: SettingsCardInfo[];
};

const sectionTitle = 'text-sm font-extrabold';
const sectionNote = 'text-xs font-medium text-muted-foreground';

/**
 * The gear button and its settings popover: theme (this device), cards (order, visibility,
 * options; shared through the server) and backup (export, import, reset).
 */
export const SettingsPanel = ({ theme, onThemeChange, controller, cards }: SettingsPanelProps): React.JSX.Element => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const panelId = useId();
  const { settings, storage, update } = controller;
  const readOnly = storage !== null && !storage.writable;

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const onKey = (event: KeyboardEvent): void => {
      // Escape during a keyboard drag cancels the drag, not the panel.
      if (event.key === 'Escape' && !dragging.current) {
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

  const importText = async (text: string): Promise<void> => {
    const result = parseSettingsFile(text);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    if (result.theme) {
      onThemeChange(result.theme);
    }
    setMessage((await update(() => result.settings)) ? 'Settings imported.' : 'Import failed: the settings could not be saved.');
  };

  const reset = async (): Promise<void> => {
    if (!window.confirm('Reset the card order, visibility and options to the defaults on every device?')) {
      return;
    }
    setMessage((await update(() => defaultSettings())) ? 'Settings reset.' : 'Reset failed: the settings could not be saved.');
  };

  const items = cardListItems(settings, cards);

  return (
    <div ref={panelRef} className="relative">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="panel-shadow aria-expanded:bg-sky-soft aria-expanded:text-sky-ink"
        aria-label="Settings"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((current) => !current);
          setMessage(null);
        }}
      >
        <Settings2 className="h-4 w-4" aria-hidden="true" />
      </Button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Settings"
          className="pop-in absolute right-0 top-12 max-h-[calc(100dvh-6rem)] w-[min(24rem,calc(100vw-2rem))] space-y-5 overflow-y-auto rounded-[1.75rem] border border-border/70 bg-popover p-5 text-popover-foreground popover-shadow dark:border-input"
        >
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={sectionTitle}>Theme</h2>
              <p className={sectionNote}>Just this device</p>
            </div>
            <ThemePicker value={theme} onChange={onThemeChange} />
          </section>

          <SettingsNotices storage={storage} error={controller.error} onDismissError={controller.dismissError} />

          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={sectionTitle}>Cards</h2>
              <p className={sectionNote}>Drag to reorder</p>
            </div>
            <CardList
              items={items}
              disabled={readOnly || controller.status === 'loading'}
              onMove={(id, toIndex) => void update((current) => moveCard(current, id, toIndex))}
              onVisibleChange={(id, visible) => void update((current) => setCardVisible(current, id, visible))}
              onDraggingChange={(value) => {
                dragging.current = value;
              }}
              renderOptions={(item) =>
                item.defaultOptions ? (
                  <CardOptionsForm
                    id={item.id}
                    title={item.title}
                    stored={item.storedOptions}
                    defaults={item.defaultOptions as Record<string, unknown>}
                    disabled={readOnly}
                    onSave={(options) => update((current) => setCardOptions(current, item.id, options))}
                  />
                ) : (
                  <p className={sectionNote}>Loading options…</p>
                )
              }
            />
            <p className={sectionNote}>Shared by every device that opens this page.</p>
          </section>

          <section className="space-y-2">
            <h2 className={sectionTitle}>Backup</h2>
            <BackupActions
              disabled={readOnly}
              onExport={() => downloadSettings(settings)}
              onImport={(text) => void importText(text)}
              onReset={() => void reset()}
              message={message ?? (controller.saving ? 'Saving…' : 'Export, import or reset the shared settings.')}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
};
