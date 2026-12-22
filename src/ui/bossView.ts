import type { GameConfig } from '../data/config';
import { formatNumber, getLanguage, t } from '../i18n';
import { bossMemoryBonus, type AdaptationLevels, type Run, type RunEndSummary } from '../sim';
import { pathogenTypeName } from './pathogenLegendView';
import { mutationNotice, type MutationNoticeText } from './resistanceView';

/**
 * The notice over the battlefield (DESIGN.md "Rozhodnutí M2d-1", Hlášky): the
 * latest event of the Run. A Boss Wave starts together with its Mutation, so
 * its notice carries the Mutation too, and neither replaces the other. `id`
 * stays the same for one event, so the notice shows once per event.
 */
export type RunNotice =
  | { readonly kind: 'mutation'; readonly id: string; readonly title: string; readonly mutation: MutationNoticeText }
  | {
      readonly kind: 'bossWave';
      readonly id: string;
      readonly title: string;
      /** The boss's traits on one line. */
      readonly detail: string;
      /** The Mutation of the same Wave, or null when nothing rose then. */
      readonly mutation: MutationNoticeText | null;
    }
  | { readonly kind: 'bossDefeat'; readonly id: string; readonly title: string; readonly detail: string };

const TRAIT_SEPARATOR = ' · ';

/** The notice for the Run's latest event: a Boss Wave start, a defeated boss or a Mutation; null when there is none to show. */
export function runNotice(
  run: Pick<Run, 'config' | 'lastMutation' | 'lastBossWave' | 'bossDefeats'>,
  adaptations: AdaptationLevels,
): RunNotice | null {
  const { config, lastMutation, lastBossWave } = run;
  const waveStart = (wave: number) => (wave - 1) * config.waves.durationSeconds;
  const defeat = run.bossDefeats.at(-1);
  const mutationTime = lastMutation ? waveStart(lastMutation.wave) : -Infinity;
  const bossWaveTime = lastBossWave ? waveStart(lastBossWave.wave) : -Infinity;
  const defeatTime = defeat ? defeat.defeatedAtSeconds : -Infinity;

  if (defeat && defeatTime >= Math.max(mutationTime, bossWaveTime)) {
    const memory = bossMemoryBonus(config, defeat.wave, adaptations);
    return {
      kind: 'bossDefeat',
      id: `bossDefeat:${defeat.wave}:${defeat.defeatedAtSeconds}`,
      title: t('notices.bossDefeatedTitle', { name: pathogenTypeName(defeat.pathogenTypeId) }),
      detail: t('notices.bossDefeatedMemory', { count: memory, memory: formatNumber(memory, getLanguage()) }),
    };
  }
  if (lastBossWave && bossWaveTime >= mutationTime) {
    const sameWaveMutation = lastMutation?.wave === lastBossWave.wave ? lastMutation : null;
    return {
      kind: 'bossWave',
      id: `bossWave:${lastBossWave.wave}`,
      title: t('notices.bossWaveTitle', { name: pathogenTypeName(lastBossWave.pathogenTypeId) }),
      detail: bossTraits(config, lastBossWave.pathogenTypeId),
      mutation: mutationNotice(sameWaveMutation),
    };
  }
  const mutation = mutationNotice(lastMutation);
  if (!lastMutation || !mutation) return null;
  return { kind: 'mutation', id: `mutation:${lastMutation.wave}`, title: mutation.title, mutation };
}

/** What sets the boss apart, from its config: "Regenerates · Opsonization stops the regeneration · Cannot be engulfed". */
function bossTraits(config: GameConfig, pathogenTypeId: GameConfig['bossWave']['pathogenTypeId']): string {
  const boss = config.pathogenTypes[pathogenTypeId].boss;
  if (!boss) return '';
  const traits: string[] = [];
  if (boss.regenerationFractionPerSecond > 0) traits.push(t('notices.bossTraits.regenerates'), t('notices.bossTraits.opsonizationStopsRegeneration'));
  if (boss.engulfImmune) traits.push(t('notices.bossTraits.engulfImmune'));
  return traits.join(TRAIT_SEPARATOR);
}

/**
 * The Run End count of defeated bosses ("Bosses defeated: N"), once the Run
 * reached a Boss Wave (so a 0 there tells the player there was one); null before.
 */
export function bossesDefeatedStat(config: GameConfig, runEnd: Pick<RunEndSummary, 'waveReached' | 'bossDefeats'>): string | null {
  if (runEnd.waveReached < config.bossWave.interval && runEnd.bossDefeats.length === 0) return null;
  return formatNumber(runEnd.bossDefeats.length, getLanguage());
}
