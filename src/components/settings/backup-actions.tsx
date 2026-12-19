import { useRef } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';

export type BackupActionsProps = {
  /** Turns import and reset off (settings can't be saved on this server). Export always works. */
  disabled?: boolean;
  onExport: () => void;
  /** Gets the chosen file's text. */
  onImport: (text: string) => void;
  onReset: () => void;
  /** Result of the last action, read out politely. */
  message: string;
};

/** Export, import and reset of the shared settings. */
export const BackupActions = ({ disabled, onExport, onImport, onReset, message }: BackupActionsProps): React.JSX.Element => {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" onClick={onExport}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export
        </Button>
        <Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" disabled={disabled} onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Import
        </Button>
        <Button type="button" variant="ghost" size="sm" className="pointer-coarse:h-11" disabled={disabled} onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Import settings file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) {
              void file.text().then(onImport, () => onImport(''));
            }
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {message}
      </p>
    </>
  );
};
