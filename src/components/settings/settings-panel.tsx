import { useEffect, useId, useRef, useState } from 'react';
import { Settings2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SettingsController } from '@/hooks/use-settings';
import { downloadSettings, parseSettingsFile } from '@/lib/settings-file';
import type { Theme } from '@/lib/theme';
import { defaultSettings, moveCard, setCardOptions, setCardVisible, storedCardOptions, type SettingsDocument } from '@/settings';

import { BackupActions } from './backup-actions';
import { CardList } from './card-list';
import { cardListItems } from './card-list-items';
import { CardOptionsForm } from './card-options-form';
import { noticeClass, SettingsNotices } from './settings-notices';
import { ThemePicker } from './theme-picker';
import type { SettingsCardInfo } from './types';

export type SettingsPanelProps = {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  /** The shared settings (`useSettings`). */
  controller: SettingsController;
  /** Every card, with title, configured flag and default options (`settingsCardInfos`). */
  cards: SettingsCardInfo[];
  /** True when the default options could not be loaded (`/api/cards` failed). */
  cardsFailed?: boolean;
  onRetryCards?: () => void;
};

const sectionTitle = 'font-serif text-xl font-bold';

/**
 * The gear button and its settings popover: theme (this device), cards (order, visibility,
 * options; shared through the server) and backup (export, import, reset).
 */
export const SettingsPanel = ({ theme, onThemeChange, controller, cards, cardsFailed, onRetryCards }: SettingsPanelProps): React.JSX.Element => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  /** Counts imports and resets, so that a slow one does not report over a later one, even one that was refused at once. */
  const lastAction = useRef(0);
  const panelId = useId();
  const { settings, storage, update } = controller;
  const readOnly = storage !== null && !storage.writable;
  // Nothing may be written before the first load worked: a failed load shows defaults, and saving
  // them would replace the server's settings.
  const locked = readOnly || controller.status !== 'ready';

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

  const saveAll = async (next: SettingsDocument, done: string, failed: string): Promise<void> => {
    lastAction.current += 1;
    const action = lastAction.current;
    const saved = await update(() => next);
    if (action === lastAction.current) {
      setMessage(saved ? done : failed);
    }
  };

  const importText = async (text: string): Promise<void> => {
    const result = parseSettingsFile(text);
    if (!result.ok) {
      lastAction.current += 1;
      setMessage(result.error);
      return;
    }
    if (result.theme) {
      onThemeChange(result.theme);
    }
    await saveAll(result.settings, 'Settings imported.', 'Import failed: the settings could not be saved.');
  };

  const reset = async (): Promise<void> => {
    if (!window.confirm('Reset the card order, visibility and options to the defaults on every device?')) {
      return;
    }
    await saveAll(defaultSettings(), 'Settings reset.', 'Reset failed: the settings could not be saved.');
  };

  const items = cardListItems(settings, cards);

  return (
    <div ref={panelRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="Settings"
        className="h-11 w-11 text-muted-foreground hover:text-primary"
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
        // On phones (narrow or short screens) a scrim covers the page; tapping it closes the sheet.
        <div className="fixed inset-0 z-40 hidden bg-black/35 sheet:block" aria-hidden="true" onClick={() => setOpen(false)} />
      ) : null}

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Settings"
          className={[
            'absolute right-0 top-11 z-50 max-h-[calc(100dvh-5rem)] w-[min(22rem,calc(100vw-2rem))] space-y-4 overflow-y-auto overscroll-contain rounded-lg border bg-card p-4 text-card-foreground panel-shadow',
            // Phones: a full-height sheet from the right, full width in portrait, clear of the notch and home indicator.
            'sheet:fixed sheet:inset-y-0 sheet:right-0 sheet:top-0 sheet:max-h-none sheet:w-full sheet:max-w-[26rem] sheet:rounded-none sheet:border-y-0 sheet:border-r-0',
            'sheet:pt-[max(1rem,env(safe-area-inset-top))] sheet:pr-[max(1rem,env(safe-area-inset-right))] sheet:pb-[max(1.5rem,env(safe-area-inset-bottom))]'
          ].join(' ')}
        >
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className={sectionTitle}>Theme</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-my-2 -mr-2 hidden h-11 w-11 text-muted-foreground sheet:inline-flex"
                aria-label="Close settings"
                onClick={() => setOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <ThemePicker value={theme} onChange={onThemeChange} />
          </section>

          <SettingsNotices
            storage={storage}
            error={controller.error}
            onDismissError={controller.dismissError}
            loadFailed={controller.status === 'error'}
            onRetry={() => void controller.reload()}
          />

          <section className="space-y-2">
            <h2 className={sectionTitle}>Cards</h2>
            <CardList
              items={items}
              disabled={locked}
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
                    // The confirmed settings, so a change that fails to save leaves the edits in the form.
                    stored={storedCardOptions(controller.saved, item.id)}
                    defaults={item.defaultOptions as Record<string, unknown>}
                    disabled={locked}
                    onSave={(change) => update((current) => setCardOptions(current, item.id, change(storedCardOptions(current, item.id))))}
                  />
                ) : cardsFailed ? (
                  <div className={`${noticeClass} space-y-1 border-destructive/30 bg-destructive/10`} role="alert">
                    <p>The options could not be loaded.</p>
                    <button type="button" className="font-semibold underline underline-offset-2 pointer-coarse:min-h-11" onClick={onRetryCards}>
                      Retry
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Loading options…</p>
                )
              }
            />
            <p className="text-xs text-muted-foreground">Shared by every device that opens this page.</p>
          </section>

          <section className="space-y-2">
            <h2 className={sectionTitle}>Backup</h2>
            <BackupActions
              disabled={locked}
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
