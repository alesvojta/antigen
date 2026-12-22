import { readyAbility, type NudgeId } from '../game/nudges';
import { t } from '../i18n';
import type { Run } from '../sim';
import { abilityKey } from './abilityBarView';

/** The one-line sentence of a Nudge; the Ability Nudge names the first ready Ability and its key. */
export function nudgeText(run: Run, nudgeId: NudgeId): string {
  if (nudgeId !== 'ability') return t(`nudges.${nudgeId}`);
  const abilityId = readyAbility(run) ?? run.abilities[0]?.abilityId ?? 'fever';
  return t('nudges.ability', { key: abilityKey(abilityId), name: t(`abilities.names.${abilityId}`) });
}
