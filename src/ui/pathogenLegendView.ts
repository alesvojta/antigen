import type { PathogenTypeId } from '../data/config';
import { t } from '../i18n';
import { newPathogenTypes, secondsIntoWave, wavePathogenTypes, type Run } from '../sim';

/** How long (game seconds from the Wave start) a Pathogen Type new in the Run stays highlighted. */
export const NEW_HIGHLIGHT_SECONDS = 8;

export interface PathogenLegendRow {
  readonly pathogenTypeId: PathogenTypeId;
  readonly name: string;
  /** Behaviour and a hint how to counter it, numbers from the config. */
  readonly description: string;
  /** First appearance in this Run, during the first seconds of the Wave. */
  readonly isNew: boolean;
}

/**
 * The Pathogen legend: a row per Pathogen Type of the current Wave, its main
 * type first (DESIGN: Legenda Pathogenů).
 */
export function pathogenLegend(run: Pick<Run, 'config' | 'wave' | 'elapsedSeconds'>): PathogenLegendRow[] {
  const { config, wave } = run;
  // Wave 1 is skipped: its type opens every Run, so a highlight there would only be noise.
  const highlighted = wave > 1 && secondsIntoWave(run) < NEW_HIGHLIGHT_SECONDS ? newPathogenTypes(config, wave) : [];
  return wavePathogenTypes(config, wave).map((pathogenTypeId) => ({
    pathogenTypeId,
    name: pathogenTypeName(pathogenTypeId),
    description: pathogenTypeDescription(run.config, pathogenTypeId),
    isNew: highlighted.includes(pathogenTypeId),
  }));
}

export function pathogenTypeName(pathogenTypeId: PathogenTypeId): string {
  return t(`pathogenTypes.${pathogenTypeId}.name`);
}

function pathogenTypeDescription(config: Run['config'], pathogenTypeId: PathogenTypeId): string {
  const type = config.pathogenTypes[pathogenTypeId];
  return t(`pathogenTypes.${pathogenTypeId}.description`, {
    count: type.split?.count ?? 0,
    size: type.spawnGroup?.size ?? 1,
  });
}
