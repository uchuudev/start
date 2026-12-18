import { X } from 'lucide-react';

import type { SettingsStorageStatus } from '@/settings';

export type SettingsNoticesProps = {
  storage: SettingsStorageStatus | null;
  /** The last load or save error. */
  error: string | null;
  onDismissError: () => void;
};

const noticeClass = 'rounded-sm border-l-2 px-2.5 py-2 text-xs leading-relaxed [&_code]:font-mono [&_code]:text-[11px]';

/** Why settings can't be saved, a recovered settings file, or the last error. Renders nothing when all is well. */
export const SettingsNotices = ({ storage, error, onDismissError }: SettingsNoticesProps): React.JSX.Element | null => {
  const readOnly = storage !== null && !storage.writable;
  if (!readOnly && !storage?.recovered && !error) {
    return null;
  }

  return (
    <div className="space-y-2">
      {readOnly ? (
        <p className={`${noticeClass} border-down bg-down/10`} role="status" data-notice="read-only">
          Settings can&apos;t be saved on this server: its data directory (<code>DATA_DIR</code>) is not writable. Changes are turned off;
          export still works.
        </p>
      ) : null}
      {storage?.recovered ? (
        <p className={`${noticeClass} border-warn bg-warn/10`} role="status" data-notice="recovered">
          The saved settings file was unreadable, so defaults are in use. The old file was kept as <code>settings.json.bak</code>.
        </p>
      ) : null}
      {error && !readOnly ? (
        <div className={`${noticeClass} flex items-start justify-between gap-2 border-down bg-down/10`} role="alert" data-notice="error">
          <span>{error}</span>
          <button type="button" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground" aria-label="Dismiss" onClick={onDismissError}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
};
