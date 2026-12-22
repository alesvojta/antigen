import type { AbilityId } from '../data/config';
import type { Run } from '../sim';

/** Sounds the audio layer plays (docs/design/audio.md: Rozsah). */
export const audioCueIds = [
  'pathogenDestroyed',
  'immuneCellPlaced',
  'levelPurchased',
  'milestoneReached',
  'differentiation',
  'apoptosis',
  'mutation',
  'bossWave',
  'bossDefeated',
  'collapse',
  'feverCast',
  'inflammationCast',
  'vaccinationCast',
] as const;
export type AudioCue = (typeof audioCueIds)[number];

/** What the audio layer remembers of an Immune Cell between frames. */
export interface AudioImmuneCell {
  readonly id: number;
  /** Its Immune Cell Type, or its Differentiated Type once differentiated. */
  readonly kind: string;
  readonly level: number;
  /** Milestone Levels reached so far. */
  readonly milestones: number;
}

/** What the audio layer remembers of an unlocked Ability between frames. */
export interface AudioAbility {
  readonly abilityId: AbilityId;
  readonly cooldownSecondsLeft: number;
}

const castCues: Readonly<Record<AbilityId, AudioCue>> = {
  fever: 'feverCast',
  inflammation: 'inflammationCast',
  vaccination: 'vaccinationCast',
};

/**
 * The few values of a Run the audio layer diffs between frames. The Run is
 * mutated in place, so these are copies; `run` only tells a new Run apart.
 */
export interface AudioSnapshot {
  readonly run: object;
  readonly pathogensDestroyed: number;
  readonly mutationWave: number | null;
  readonly bossWave: number | null;
  readonly bossDefeats: number;
  readonly collapsed: boolean;
  /** Per Slot index. */
  readonly immuneCells: readonly (AudioImmuneCell | null)[];
  /** Per Run Upgrade, in a fixed order. */
  readonly runUpgradeLevels: readonly number[];
  /** For the ambient loop's intensity (docs/design/audio.md: M5-4). */
  readonly pathogensOnBattlefield: number;
  readonly bossOnBattlefield: boolean;
  /** The unlocked Abilities (docs/design/audio.md: M5-4 signály Abilities). */
  readonly abilities: readonly AudioAbility[];
}

export function takeAudioSnapshot(run: Run): AudioSnapshot {
  const interval = run.config.immuneCellLevels.milestoneInterval;
  return {
    run,
    pathogensDestroyed: run.pathogensDestroyed,
    mutationWave: run.lastMutation?.wave ?? null,
    bossWave: run.lastBossWave?.wave ?? null,
    bossDefeats: run.bossDefeats.length,
    collapsed: run.runEnd?.reason === 'collapse',
    immuneCells: run.slots.map(({ immuneCell }) =>
      immuneCell
        ? {
            id: immuneCell.id,
            kind: immuneCell.differentiatedTypeId ?? immuneCell.immuneCellTypeId,
            level: immuneCell.level,
            milestones: Math.floor(immuneCell.level / interval),
          }
        : null,
    ),
    runUpgradeLevels: Object.values(run.runUpgrades).map((upgrade) => upgrade.level),
    pathogensOnBattlefield: run.pathogens.length,
    bossOnBattlefield: run.pathogens.some((pathogen) => run.config.pathogenTypes[pathogen.pathogenTypeId].boss !== undefined),
    abilities: run.abilities.map(({ abilityId, cooldownSecondsLeft }) => ({
      abilityId,
      cooldownSecondsLeft,
    })),
  };
}

/**
 * The cues to play for what changed between two frames, each at most once and
 * in `audioCueIds` order. Silent for the first frame and a new Run; a Boss
 * Wave swallows its Mutation, a Collapse everything else. An Ability cast
 * shows as its Cooldown starting (Vaccination has no effect to watch); an
 * ended Fever or Inflammation as its effect running out.
 */
export function audioCues(previous: AudioSnapshot | null, next: AudioSnapshot): AudioCue[] {
  if (!previous || previous.run !== next.run) return [];
  if (next.collapsed) return previous.collapsed ? [] : ['collapse'];

  const cues = new Set<AudioCue>();
  if (next.pathogensDestroyed > previous.pathogensDestroyed) cues.add('pathogenDestroyed');

  next.immuneCells.forEach((cell, index) => {
    const before = previous.immuneCells[index] ?? null;
    if (cell && (!before || before.id !== cell.id)) cues.add('immuneCellPlaced');
    else if (!cell && before) cues.add('apoptosis');
    else if (cell && before) {
      if (cell.kind !== before.kind) cues.add('differentiation');
      if (cell.milestones > before.milestones) cues.add('milestoneReached');
      else if (cell.level > before.level) cues.add('levelPurchased');
    }
  });
  if (next.runUpgradeLevels.some((level, index) => level > (previous.runUpgradeLevels[index] ?? 0))) {
    cues.add('levelPurchased');
  }

  if (next.bossWave !== null && next.bossWave !== previous.bossWave) cues.add('bossWave');
  else if (next.mutationWave !== null && next.mutationWave !== previous.mutationWave) cues.add('mutation');
  if (next.bossDefeats > previous.bossDefeats) cues.add('bossDefeated');

  for (const ability of next.abilities) {
    const before = previous.abilities.find((a) => a.abilityId === ability.abilityId);
    if (!before) continue;
    if (ability.cooldownSecondsLeft > before.cooldownSecondsLeft) cues.add(castCues[ability.abilityId]);
  }

  return audioCueIds.filter((cue) => cues.has(cue));
}
