import { abilityIds, type AbilityId, type GameConfig } from '../data/config';
import { formatNumber, formatStat, getLanguage, t } from '../i18n';
import { vaccinationTarget, type AbilityState, type Run } from '../sim';

/**
 * One Ability Bar button (GLOSSARY: Ability Bar). `ready`: can be cast;
 * `active`: its effect runs; `coolingDown`: its Cooldown runs; `unavailable`:
 * charged but nothing to do (Vaccination while every Resistance is 0).
 */
export interface AbilityButton {
  readonly abilityId: AbilityId;
  /** The keyboard key that casts it: its place in `abilityIds` ("1"–"3"), not on the bar. */
  readonly key: string;
  /** Short name, e.g. "Fever". */
  readonly name: string;
  readonly status: 'ready' | 'active' | 'coolingDown' | 'unavailable';
  /** Whole seconds of the effect (`active`) or Cooldown (`coolingDown`) left, rounded up; null otherwise. */
  readonly secondsLeft: string | null;
  /** Share of the effect (`active`) or Cooldown (`coolingDown`) still left, 0–1; 0 otherwise. */
  readonly progress: number;
  /** Hover hint and accessible label: name, key, effect with its numbers, then the state. */
  readonly label: string;
}

/** The Ability Bar's buttons in `abilityIds` order, or null when it is hidden (no Ability unlocked, or after Run End). */
export function abilityBar(run: Run): AbilityButton[] | null {
  if (run.runEnd || run.abilities.length === 0) return null;
  return run.abilities.map((ability) => abilityButton(run, ability));
}

function abilityButton(run: Run, ability: AbilityState): AbilityButton {
  const { abilityId, cooldownSecondsLeft, effectSecondsLeft } = ability;
  const language = getLanguage();
  const name = t(`abilities.names.${abilityId}`);
  const key = abilityKey(abilityId);
  const abilityConfig = run.config.abilities[abilityId];
  const target = abilityId === 'vaccination' ? vaccinationTarget(run) : null;

  let status: AbilityButton['status'];
  let seconds = 0;
  let progress = 0;
  if (effectSecondsLeft > 0) {
    status = 'active';
    seconds = effectSecondsLeft;
    progress = effectSecondsLeft / durationOf(run.config, abilityId);
  } else if (cooldownSecondsLeft > 0) {
    status = 'coolingDown';
    seconds = cooldownSecondsLeft;
    progress = cooldownSecondsLeft / abilityConfig.cooldownSeconds;
  } else {
    status = abilityId === 'vaccination' && !target ? 'unavailable' : 'ready';
  }
  const secondsLeft = status === 'active' || status === 'coolingDown' ? formatNumber(Math.ceil(seconds), language) : null;

  const effect = effectText(run.config, abilityId, target);
  const state =
    status === 'active'
      ? t('abilities.state.active', { seconds: secondsLeft! })
      : status === 'coolingDown'
        ? t('abilities.state.coolingDown', { seconds: secondsLeft! })
        : status === 'unavailable'
          ? t('abilities.state.noResistance')
          : t('abilities.state.ready');
  const label = t('abilities.label', {
    name,
    key,
    effect,
    cooldown: formatStat(abilityConfig.cooldownSeconds, language),
    state,
  });
  return { abilityId, key, name, status, secondsLeft, progress: Math.min(Math.max(progress, 0), 1), label };
}

/** The keyboard key that casts an Ability: its place in `abilityIds` ("1"–"3"). */
export function abilityKey(abilityId: AbilityId): string {
  return String(abilityIds.indexOf(abilityId) + 1);
}

function durationOf(config: GameConfig, abilityId: AbilityId): number {
  return abilityId === 'vaccination' ? 0 : config.abilities[abilityId].durationSeconds;
}

/** A fraction as a percentage number, e.g. 0.4 → "40". */
const percent = (fraction: number) => formatStat(fraction * 100, getLanguage());

function effectText(config: GameConfig, abilityId: AbilityId, target: ReturnType<typeof vaccinationTarget>): string {
  const language = getLanguage();
  const { fever, inflammation, vaccination } = config.abilities;
  switch (abilityId) {
    case 'fever':
      return t('abilities.effects.fever', { strength: percent(fever.slowStrength), duration: formatStat(fever.durationSeconds, language) });
    case 'inflammation':
      return t('abilities.effects.inflammation', {
        bonus: percent(inflammation.damageBonus),
        duration: formatStat(inflammation.durationSeconds, language),
      });
    case 'vaccination':
      return target
        ? t('abilities.effects.vaccination', {
            resistance: t(`abilities.vaccinationTargets.${target.damageType}`),
            drop: percent(target.resistanceDrop),
          })
        : t('abilities.effects.vaccinationNoTarget', { drop: percent(vaccination.resistanceDrop) });
  }
}

/** The parts of a keydown the Ability shortcuts look at; `typing`: the focus is in a text field. */
export interface AbilityKeyPress {
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly typing: boolean;
}

/**
 * The Ability keys 1, 2, 3 cast (by `abilityIds` position), or null. Matched by
 * physical key (`code`), so they work on layouts whose top row types other
 * characters (Czech: +ěš); any modifier, or typing into a field, cancels it.
 */
export function abilityForKey(press: AbilityKeyPress): AbilityId | null {
  if (press.typing || press.ctrlKey || press.altKey || press.metaKey || press.shiftKey) return null;
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(press.code);
  return match ? (abilityIds[Number(match[1]) - 1] ?? null) : null;
}
