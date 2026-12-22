// What the HP bar over a boss shows (DESIGN.md "Rozhodnutí M2d-1", Ukazatel HP
// bosse). Visual only: reads the Pathogen and its boss config, owns no logic.
import type { BossConfig } from '../data/config';
import type { Pathogen } from '../sim';

/** The paler regeneration stretch spreads over this many seconds, then starts again. */
export const BOSS_REGENERATION_PREVIEW_SECONDS = 4;

export interface BossHpBar {
  /** HP left, 0–1. */
  readonly fraction: number;
  /** The paler stretch from the end of the red part (fractions of the bar), while regenerating; else null. */
  readonly regeneration: { readonly from: number; readonly to: number } | null;
  /** Small mark beside the bar: "+" while regenerating, an antibody Y while Opsonized (the regeneration stopped). */
  readonly mark: 'regenerating' | 'opsonized' | null;
}

/**
 * The boss HP bar at `time` (real seconds, for the spreading stretch). The
 * boss regenerates while it is hurt and not Opsonized; the stretch grows up
 * to what it regains over `BOSS_REGENERATION_PREVIEW_SECONDS`.
 */
export function bossHpBar(
  pathogen: Pick<Pathogen, 'hp' | 'maxHp' | 'opsonization'>,
  boss: Pick<BossConfig, 'regenerationFractionPerSecond'>,
  time: number,
): BossHpBar {
  const fraction = Math.min(Math.max(pathogen.hp / pathogen.maxHp, 0), 1);
  if (pathogen.opsonization) return { fraction, regeneration: null, mark: 'opsonized' };
  if (fraction <= 0 || fraction >= 1) return { fraction, regeneration: null, mark: null };
  const progress = (time % BOSS_REGENERATION_PREVIEW_SECONDS) / BOSS_REGENERATION_PREVIEW_SECONDS;
  const reach = boss.regenerationFractionPerSecond * BOSS_REGENERATION_PREVIEW_SECONDS * progress;
  return { fraction, regeneration: { from: fraction, to: Math.min(fraction + reach, 1) }, mark: 'regenerating' };
}
