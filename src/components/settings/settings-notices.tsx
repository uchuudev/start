import type { SettingsStorageStatus } from '@/settings';

export type SettingsNoticesProps = {
  storage: SettingsStorageStatus | null;
  /** The last load or save error. */
  error: string | null;
  onDismissError: () => void;
};

const noticeClass = 'border-l-2 py-1 pl-[1.5ch] text-xs';

/** Why settings can't be saved, a recovered settings file, or the last error. Renders nothing when all is well. */
export const SettingsNotices = ({ storage, error, onDismissError }: SettingsNoticesProps): React.JSX.Element | null => {
  const readOnly = storage !== null && !storage.writable;
  if (!readOnly && !storage?.recovered && !error) {
    return null;
  }

  return (
    <div className="space-y-2">
      {readOnly ? (
        <p className={`${noticeClass} border-fail`} role="status" data-notice="read-only">
          <b className="text-fail">[FAIL]</b> Settings can&apos;t be saved on this server: its data directory (<code>DATA_DIR</code>) is not writable. Changes are turned off;
          export still works.
        </p>
      ) : null}
      {storage?.recovered ? (
        <p className={`${noticeClass} border-warn`} role="status" data-notice="recovered">
          <b className="text-warn">[WARN]</b> The saved settings file was unreadable, so defaults are in use. The old file was kept as <code>settings.json.bak</code>.
        </p>
      ) : null}
      {error && !readOnly ? (
        <div className={`${noticeClass} flex items-start justify-between gap-[1ch] border-fail`} role="alert" data-notice="error">
          <span>
            <b className="text-fail">[FAIL]</b> {error}
          </span>
          <button type="button" className="shrink-0 cursor-pointer px-[0.5ch] text-muted-foreground hover:bg-foreground hover:text-background" aria-label="Dismiss" onClick={onDismissError}>
            <span aria-hidden="true">x</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};
