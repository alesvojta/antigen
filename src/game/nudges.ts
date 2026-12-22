import { runUpgradeIds, type AbilityId } from '../data/config';
import { vaccinationTarget, type Run } from '../sim';

/**
 * Nudges (GLOSSARY: Nudge; docs/design/progressive-reveal.md): one-line advice
 * shown once each, in this order of priority.
 */
export const nudgeIds = ['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability'] as const;
export type NudgeId = (typeof nudgeIds)[number];

/**
 * The Nudge to show in a Run: the first not yet done whose moment has come,
 * or null (also after Run End).
 */
export function activeNudge(run: Run, done: readonly NudgeId[]): NudgeId | null {
  if (run.runEnd) return null;
  return nudgeIds.find((id) => !done.includes(id) && isRelevant(run, id)) ?? null;
}

function isRelevant(run: Run, id: NudgeId): boolean {
  switch (id) {
    case 'runUpgrades':
      if (runUpgradeIds.some((upgradeId) => run.runUpgrades[upgradeId].level > 0)) return false;
      return runUpgradeIds.some((upgradeId) => {
        const upgrade = run.runUpgrades[upgradeId];
        return upgrade.level < run.config.runUpgrades[upgradeId].maxLevel && run.atp >= upgrade.cost;
      });
    case 'placeImmuneCell':
      return run.unlockedImmuneCellTypes.length > 0 && run.slots.some((slot) => slot.unlocked && !slot.immuneCell);
    case 'levelUp':
      return run.slots.some((slot) => slot.immuneCell && run.atp >= slot.immuneCell.levelCost);
    case 'ability':
      return readyAbility(run) !== null;
  }
}

/**
 * The first unlocked Ability that can be cast now (no effect or Cooldown
 * running; Vaccination only with a Resistance to lower), or null.
 */
export function readyAbility(run: Run): AbilityId | null {
  const ready = run.abilities.find(
    (ability) =>
      ability.cooldownSecondsLeft <= 0 &&
      ability.effectSecondsLeft <= 0 &&
      (ability.abilityId !== 'vaccination' || vaccinationTarget(run) !== null),
  );
  return ready?.abilityId ?? null;
}

/** Adds a Nudge as done, in `nudgeIds` order. Already done: the same list. */
export function markNudgeDone(done: readonly NudgeId[], id: NudgeId): readonly NudgeId[] {
  if (done.includes(id)) return done;
  return nudgeIds.filter((nudgeId) => nudgeId === id || done.includes(nudgeId));
}

/**
 * Nudges done for a save from before them (version 5 → 6): a player who has
 * finished a Run already knows the game, so all of them; a new player none.
 */
export function nudgesDoneFromPastProgress(runsCompleted: number): readonly NudgeId[] {
  return runsCompleted >= 1 ? [...nudgeIds] : [];
}
