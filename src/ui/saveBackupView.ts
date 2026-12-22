import { formatNumber, getLanguage, t } from '../i18n';
import type { ImportResult } from '../save';
import type { MetaProgress } from '../sim';

/** One row of the import confirmation: a value now and in the imported save. */
export interface SaveImportComparisonRow {
  readonly label: string;
  readonly now: string;
  readonly imported: string;
}

/** Memory and Best Wave now vs. in the save about to be imported (docs/design/offline-gain.md: Export a import savu). */
export function saveImportComparison(now: MetaProgress, imported: MetaProgress): SaveImportComparisonRow[] {
  const language = getLanguage();
  const row = (label: string, value: (progress: MetaProgress) => number) => ({
    label,
    now: formatNumber(value(now), language),
    imported: formatNumber(value(imported), language),
  });
  return [row(t('memoryTree.memory'), (p) => p.memory), row(t('memoryTree.bestWave'), (p) => p.bestWave)];
}

/** Why a pasted text could not be imported. */
export function saveImportError(reason: Extract<ImportResult, { ok: false }>['reason']): string {
  return reason === 'newerVersion' ? t('saveBackup.newerVersion') : t('saveBackup.invalid');
}
