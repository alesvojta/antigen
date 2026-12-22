import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import type { ImportResult, SaveData } from '../save';
import type { MetaProgress } from '../sim';
import { CollapsibleSection } from './CollapsibleSection';
import { saveImportComparison, saveImportError } from './saveBackupView';

/** What the Save backup section needs from the save (wired in main.tsx). */
export interface SaveBackup {
  /** The current save as text (base64). */
  exportSave(): string;
  /** Reads pasted text as an exported save. Never throws. */
  parseImport(text: string): ImportResult;
  /**
   * Replaces the save with the imported one and reloads the page.
   * Returns false (without reloading) if the save could not be written.
   */
  applyImport(data: SaveData): boolean;
}

const COPIED_FEEDBACK_MS = 1500;

type ImportState =
  | { readonly step: 'editing'; readonly error: string | null }
  | { readonly step: 'confirming'; readonly data: SaveData };

/** Memory Tree: export the save as text and import one (docs/design/offline-gain.md: Export a import savu). */
export function SaveBackupSection({ saveBackup, progress }: { saveBackup: SaveBackup; progress: MetaProgress }) {
  const [collapsed, setCollapsed] = useState(true);
  return (
    <CollapsibleSection
      id="save-backup"
      class="save-backup"
      title={t('saveBackup.title')}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
    >
      <p class="save-backup-intro">{t('saveBackup.intro')}</p>
      <ExportPart saveBackup={saveBackup} />
      <ImportPart saveBackup={saveBackup} progress={progress} />
    </CollapsibleSection>
  );
}

function ExportPart({ saveBackup }: { saveBackup: SaveBackup }) {
  const [exported, setExported] = useState<string | null>(null);
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const textArea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (copy !== 'copied') return;
    const timer = window.setTimeout(() => setCopy('idle'), COPIED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copy]);

  const copyToClipboard = async () => {
    if (exported === null) return;
    try {
      await navigator.clipboard.writeText(exported);
      setCopy('copied');
    } catch {
      setCopy('failed');
      textArea.current?.focus();
      textArea.current?.select();
    }
  };

  return (
    <div class="save-backup-part">
      <button
        type="button"
        onClick={() => {
          setExported(saveBackup.exportSave());
          setCopy('idle');
        }}
      >
        {t('saveBackup.export')}
      </button>
      {exported !== null && (
        <>
          <label class="save-backup-label" for="save-backup-export">
            {t('saveBackup.exportLabel')}
          </label>
          <textarea
            id="save-backup-export"
            ref={textArea}
            readOnly
            rows={3}
            spellcheck={false}
            value={exported}
            onFocus={(event) => event.currentTarget.select()}
          />
          <div class="save-backup-actions">
            <button type="button" onClick={copyToClipboard}>
              {t('saveBackup.copy')}
            </button>
            <span class="save-backup-copied" role="status">
              {copy === 'copied' ? t('saveBackup.copied') : ''}
            </span>
          </div>
          {copy === 'failed' && <p class="save-backup-error">{t('saveBackup.copyFailed')}</p>}
        </>
      )}
    </div>
  );
}

function ImportPart({ saveBackup, progress }: { saveBackup: SaveBackup; progress: MetaProgress }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<ImportState>({ step: 'editing', error: null });

  const tryImport = () => {
    const result = saveBackup.parseImport(text);
    setState(result.ok ? { step: 'confirming', data: result.data } : { step: 'editing', error: saveImportError(result.reason) });
  };
  const confirm = (data: SaveData) => {
    if (!saveBackup.applyImport(data)) setState({ step: 'editing', error: t('saveBackup.writeFailed') });
  };
  const error = state.step === 'editing' ? state.error : null;

  return (
    <div class="save-backup-part">
      <label class="save-backup-label" for="save-backup-import">
        {t('saveBackup.importLabel')}
      </label>
      <textarea
        id="save-backup-import"
        rows={3}
        spellcheck={false}
        value={text}
        disabled={state.step === 'confirming'}
        aria-invalid={error !== null}
        aria-describedby={error !== null ? 'save-backup-import-error' : undefined}
        onInput={(event) => {
          setText(event.currentTarget.value);
          if (error !== null) setState({ step: 'editing', error: null });
        }}
      />
      {error !== null && (
        <p id="save-backup-import-error" class="save-backup-error" role="alert">
          {error}
        </p>
      )}
      {state.step === 'editing' ? (
        <div class="save-backup-actions">
          <button type="button" disabled={text.trim() === ''} onClick={tryImport}>
            {t('saveBackup.import')}
          </button>
        </div>
      ) : (
        <div class="save-backup-confirm" role="alertdialog" aria-labelledby="save-backup-confirm-title">
          <p id="save-backup-confirm-title">{t('saveBackup.confirmTitle')}</p>
          <table class="save-backup-comparison">
            <thead>
              <tr>
                <td />
                <th scope="col">{t('saveBackup.now')}</th>
                <th scope="col">{t('saveBackup.imported')}</th>
              </tr>
            </thead>
            <tbody>
              {saveImportComparison(progress, state.data.progress).map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.now}</td>
                  <td>{row.imported}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="save-backup-actions">
            <button type="button" class="save-backup-confirm-button" onClick={() => confirm(state.data)}>
              {t('saveBackup.confirm')}
            </button>
            <button type="button" onClick={() => setState({ step: 'editing', error: null })}>
              {t('saveBackup.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
