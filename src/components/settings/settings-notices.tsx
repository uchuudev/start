import { X } from 'lucide-react';

import type { SettingsStorageStatus } from '@/settings';

export type SettingsNoticesProps = {
  storage: SettingsStorageStatus | null;
  /** The last load or save error. */
  error: string | null;
  onDismissError: () => void;
};

const noticeClass = 'rounded-2xl p-3 text-xs font-medium';

/** Why settings can't be saved, a recovered settings file, or the last error. Renders nothing when all is well. */
export const SettingsNotices = ({ storage, error, onDismissError }: SettingsNoticesProps): React.JSX.Element | null => {
  const readOnly = storage !== null && !storage.writable;
  if (!readOnly && !storage?.recovered && !error) {
    return null;
  }

  return (
    <div className="space-y-2">
      {readOnly ? (
        <p className={`${noticeClass} bg-rose-soft text-rose-ink`} role="status" data-notice="read-only">
          Settings can&apos;t be saved on this server: its data directory (<code>DATA_DIR</code>) is not writable. Changes are turned off;
          export still works.
        </p>
      ) : null}
      {storage?.recovered ? (
        <p className={`${noticeClass} bg-peach-soft text-peach-ink`} role="status" data-notice="recovered">
          The saved settings file was unreadable, so defaults are in use. The old file was kept as <code>settings.json.bak</code>.
        </p>
      ) : null}
      {error && !readOnly ? (
        <div className={`${noticeClass} flex items-start justify-between gap-2 bg-rose-soft text-rose-ink`} role="alert" data-notice="error">
          <span>{error}</span>
          <button type="button" className="-m-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/10" aria-label="Dismiss" onClick={onDismissError}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
};
