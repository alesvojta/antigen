import { abilityIds, type AbilityId, type GameConfig } from '../data/config';
import { resistedDamageTypes, type ResistedDamageType } from './damage';
import type { MutableRunEncounters, Run } from './run';

/** GLOSSARY: Ability. One unlocked Ability in a Run; locked Abilities have none. */
export interface AbilityState {
  readonly abilityId: AbilityId;
  /** Game time until it can be cast again (Cooldown); 0 = ready. */
  readonly cooldownSecondsLeft: number;
  /** Game time its effect still lasts; 0 = no effect (always 0 for Vaccination, which acts at once). */
  readonly effectSecondsLeft: number;
}

/** The result of a Vaccination, for the UI notice (like `Mutation`). */
export interface Vaccination {
  /** The Wave it was cast in. */
  readonly wave: number;
  readonly atSeconds: number;
  readonly damageType: ResistedDamageType;
  /** How much its Resistance actually dropped (0.12 = 12 percentage points). */
  readonly resistanceDrop: number;
}

export type AbilityCastResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'locked' | 'coolingDown' | 'noResistance' | 'runEnded' };

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** The part of the Run state Abilities read and change. */
interface AbilityHost {
  readonly config: GameConfig;
  readonly wave: number;
  readonly elapsedSeconds: number;
  readonly runEnd: unknown;
  resistance: Record<ResistedDamageType, number>;
  abilities: Mutable<AbilityState>[];
  lastVaccination: Vaccination | null;
  encounters: MutableRunEncounters;
}

const host = (run: Run) => run as unknown as AbilityHost;

/** Tolerance for float noise when counting time down in fixed steps. */
const TIME_EPSILON = 1e-9;

/** The Abilities of a new Run: the unlocked ones, in `abilityIds` order, all ready. */
export function createAbilityStates(unlocked: readonly AbilityId[]): Mutable<AbilityState>[] {
  return abilityIds
    .filter((id) => unlocked.includes(id))
    .map((abilityId) => ({ abilityId, cooldownSecondsLeft: 0, effectSecondsLeft: 0 }));
}

/**
 * Casts an Ability (also while paused: its effect and Cooldown run from the
 * next step). Fever and Inflammation start their effect; Vaccination lowers
 * the highest Resistance at once (see `vaccinationTarget`) and records it in
 * `lastVaccination`.
 */
export function castAbility(run: Run, abilityId: AbilityId): AbilityCastResult {
  const state = host(run);
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  const ability = state.abilities.find((a) => a.abilityId === abilityId);
  if (!ability) return { ok: false, reason: 'locked' };
  if (ability.cooldownSecondsLeft > 0) return { ok: false, reason: 'coolingDown' };
  const abilities = state.config.abilities;
  if (abilityId === 'vaccination') {
    const target = vaccinationTarget(run);
    if (!target) return { ok: false, reason: 'noResistance' };
    state.resistance[target.damageType] -= target.resistanceDrop;
    state.lastVaccination = { wave: state.wave, atSeconds: state.elapsedSeconds, ...target };
  } else {
    ability.effectSecondsLeft = abilities[abilityId].durationSeconds;
  }
  ability.cooldownSecondsLeft = abilities[abilityId].cooldownSeconds;
  if (!state.encounters.castAbilities.includes(abilityId)) state.encounters.castAbilities.push(abilityId);
  return { ok: true };
}

/**
 * What Vaccination would do now: the Damage Type with the highest Resistance
 * (ties: first in `resistedDamageTypes` order) and how much it would drop
 * (never below 0); null while every Resistance is 0.
 */
export function vaccinationTarget(run: Run): Pick<Vaccination, 'damageType' | 'resistanceDrop'> | null {
  const { resistance, config } = run;
  const damageType = resistedDamageTypes.reduce((best, next) => (resistance[next] > resistance[best] ? next : best));
  if (resistance[damageType] <= 0) return null;
  return { damageType, resistanceDrop: Math.min(config.abilities.vaccination.resistanceDrop, resistance[damageType]) };
}

/** Counts Cooldowns and effects down by one fixed step. */
export function advanceAbilities(run: Run, dt: number): void {
  for (const ability of host(run).abilities) {
    ability.cooldownSecondsLeft = countDown(ability.cooldownSecondsLeft, dt);
    ability.effectSecondsLeft = countDown(ability.effectSecondsLeft, dt);
  }
}

function countDown(seconds: number, dt: number): number {
  const left = seconds - dt;
  return left > TIME_EPSILON ? left : 0;
}

function isActive(run: Run, abilityId: AbilityId): boolean {
  return run.abilities.some((a) => a.abilityId === abilityId && a.effectSecondsLeft > 0);
}

/** Fraction of speed Fever takes away from Pathogens now (before a boss's `slowFactor`); 0 without Fever. */
export function feverSlowStrength(run: Run): number {
  return isActive(run, 'fever') ? run.config.abilities.fever.slowStrength : 0;
}

/** Multiplier of all damage to Pathogens now: 1 + Inflammation's bonus while it lasts, else 1. */
export function inflammationDamageMultiplier(run: Run): number {
  return isActive(run, 'inflammation') ? 1 + run.config.abilities.inflammation.damageBonus : 1;
}
