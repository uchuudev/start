import { X } from 'lucide-react';

import type { SettingsStorageStatus } from '@/settings';

export type SettingsNoticesProps = {
  storage: SettingsStorageStatus | null;
  /** The last load or save error. */
  error: string | null;
  onDismissError: () => void;
  /** True when the first load failed: defaults are shown and changes are turned off until a retry works. */
  loadFailed?: boolean;
  onRetry?: () => void;
};

export const noticeClass = 'rounded-md border p-2 text-xs';

/** Why settings can't be saved, a recovered settings file, or the last error. Renders nothing when all is well. */
export const SettingsNotices = ({ storage, error, onDismissError, loadFailed, onRetry }: SettingsNoticesProps): React.JSX.Element | null => {
  const readOnly = storage !== null && !storage.writable;
  if (!readOnly && !storage?.recovered && !error && !loadFailed) {
    return null;
  }

  return (
    <div className="space-y-2">
      {readOnly ? (
        <p className={`${noticeClass} border-destructive/30 bg-destructive/10`} role="status" data-notice="read-only">
          Settings can&apos;t be saved on this server: its data directory (<code>DATA_DIR</code>) is not writable. Changes are turned off;
          export still works.
        </p>
      ) : null}
      {loadFailed ? (
        <div className={`${noticeClass} space-y-1 border-destructive/30 bg-destructive/10`} role="alert" data-notice="load-failed">
          <p>
            The settings could not be loaded{error ? ` (${error})` : ''}, so defaults are shown and changes are turned off.
          </p>
          {onRetry ? (
            <button type="button" className="font-semibold underline underline-offset-2 pointer-coarse:min-h-11" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
      {storage?.recovered ? (
        <p className={`${noticeClass} bg-muted/40`} role="status" data-notice="recovered">
          The saved settings file was unreadable, so defaults are in use. The old file was kept next to it as <code>settings.json.&lt;time&gt;.bak</code>.
        </p>
      ) : null}
      {error && !readOnly && !loadFailed ? (
        <div className={`${noticeClass} flex items-start justify-between gap-2 border-destructive/30 bg-destructive/10`} role="alert" data-notice="error">
          <span>{error}</span>
          <button
            type="button"
            className="flex shrink-0 items-center justify-center text-muted-foreground hover:text-foreground pointer-coarse:-m-2 pointer-coarse:h-11 pointer-coarse:w-11"
            aria-label="Dismiss" onClick={onDismissError}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
};
