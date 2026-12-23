// Pure logic of an Immune Cell falling apart by Apoptosis (no Pixi), so it can be unit-tested.
// Visual only: in the simulation the Slot is free at once (docs/design/immune-cells.md).
import type { ImmuneCellKindId } from '../sim';
import { idUnit } from './geometry';

/** The cell "boils" (blebs swell and sink back along its membrane) and shrinks for this long, in real seconds… */
export const APOPTOSIS_BOIL_SECONDS = 1;
/** …then falls apart: the cell gives way to its apoptotic bodies over this long… */
const BREAK_SECONDS = 0.25;
/** …which drift apart and fade until this long after the start. */
export const APOPTOSIS_SECONDS = 2.3;
/** The apoptotic bodies start fading this long after the start. */
const FADE_START_SECONDS = 1.6;

/** The cell shrinks to this share of its size while it boils. */
const SHRUNKEN_SCALE = 0.72;

export const BLEB_COUNT = 12;
/** One bleb swells and sinks back over this long (shortest; each up to 60 % slower), then again elsewhere. */
const BLEB_SECONDS = 0.28;
/** Largest bleb radius, as a share of the cell's radius. */
const BLEB_SIZE = 0.26;

export const APOPTOTIC_BODY_COUNT = 6;
/** Every this-many-th apoptotic body carries a piece of the nucleus. */
export const NUCLEUS_FRAGMENT_EVERY = 2;
/** Size of an apoptotic body, as a share of the cell's radius (from the seed). */
const BODY_MIN_SIZE = 0.2;
const BODY_MAX_SIZE = 0.36;
/** Apoptotic bodies start inside the shrunken cell and drift out to between these multiples of its radius. */
const BODY_START_REACH = 0.4;
const BODY_MIN_REACH = 0.85;
const BODY_MAX_REACH = 1.3;

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};
/** 0 while the cell is whole, 1 once it has fallen apart. */
const broken = (age: number) => smooth((age - APOPTOSIS_BOIL_SECONDS) / BREAK_SECONDS);

/** The whole cell `age` seconds into its Apoptosis (negative: before it): how much it has shrunk and its opacity. */
export function apoptosisCell(age: number): { readonly scale: number; readonly alpha: number } {
  return {
    scale: 1 - (1 - SHRUNKEN_SCALE) * smooth((age - APOPTOSIS_BOIL_SECONDS * 0.25) / (APOPTOSIS_BOIL_SECONDS * 0.75)),
    alpha: 1 - broken(age),
  };
}

/** A round piece of the cell, relative to its centre, in multiples of its radius. */
export interface ApoptosisPiece {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
}

/** Bleb `index` on the membrane; radius 0 when there is none now. */
export function apoptosisBleb(seed: number, index: number, age: number): ApoptosisPiece {
  if (age <= 0) return { x: 0, y: 0, radius: 0, alpha: 0 };
  const cycles = age / (BLEB_SECONDS * (1 + 0.6 * idUnit(seed, 300 + index))) + idUnit(seed, 320 + index);
  const cycle = Math.floor(cycles);
  // Each time the bleb comes up at another place in its own stretch of the membrane.
  const angle = ((index + idUnit(seed, 340 + index + cycle * BLEB_COUNT)) / BLEB_COUNT) * Math.PI * 2;
  const vigour = smooth(age / (APOPTOSIS_BOIL_SECONDS * 0.6));
  const { scale, alpha } = apoptosisCell(age);
  return {
    x: Math.cos(angle) * scale,
    y: Math.sin(angle) * scale,
    radius: BLEB_SIZE * vigour * (0.6 + 0.4 * idUnit(seed, 480 + index)) * Math.sin((cycles - cycle) * Math.PI),
    alpha,
  };
}

/** Apoptotic body `index`: a piece of the cell wrapped in its own membrane, drifting out and fading. */
export function apoptoticBody(seed: number, index: number, age: number): ApoptosisPiece {
  const drift = clamp01((age - APOPTOSIS_BOIL_SECONDS) / (APOPTOSIS_SECONDS - APOPTOSIS_BOIL_SECONDS));
  const eased = 1 - (1 - drift) ** 2;
  const angle = ((index + 0.5 * idUnit(seed, 500 + index)) / APOPTOTIC_BODY_COUNT) * Math.PI * 2 + idUnit(seed, 510) * Math.PI * 2;
  const reach = BODY_MIN_REACH + (BODY_MAX_REACH - BODY_MIN_REACH) * idUnit(seed, 520 + index);
  const distance = BODY_START_REACH + (reach - BODY_START_REACH) * eased;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    radius: BODY_MIN_SIZE + (BODY_MAX_SIZE - BODY_MIN_SIZE) * idUnit(seed, 530 + index),
    alpha: broken(age) * (1 - smooth((age - FADE_START_SECONDS) / (APOPTOSIS_SECONDS - FADE_START_SECONDS))),
  };
}

/** The Immunopedia's loop: the cell fades in, rests whole, dies by Apoptosis, and its place stays empty for a moment. */
const LOOP_FADE_IN_SECONDS = 0.5;
const LOOP_WHOLE_SECONDS = 1.6;
const LOOP_EMPTY_SECONDS = 0.5;
export const APOPTOSIS_LOOP_SECONDS = LOOP_WHOLE_SECONDS + APOPTOSIS_SECONDS + LOOP_EMPTY_SECONDS;

/** Where the loop is at `time`: the age of the Apoptosis (negative while the cell is whole) and the opacity of it all. */
export function apoptosisLoop(time: number): { readonly age: number; readonly alpha: number } {
  const phase = time % APOPTOSIS_LOOP_SECONDS;
  return { age: phase - LOOP_WHOLE_SECONDS, alpha: smooth(phase / LOOP_FADE_IN_SECONDS) };
}

/** An Immune Cell as last seen in its Slot. */
export interface SeenImmuneCell {
  readonly id: number;
  readonly slotIndex: number;
  readonly kind: ImmuneCellKindId;
  readonly x: number;
  readonly y: number;
  readonly level: number;
}

export interface DyingImmuneCell extends SeenImmuneCell {
  /** Seconds since its Apoptosis started. */
  readonly age: number;
}

/**
 * Remembers the Immune Cells drawn last frame and plays the Apoptosis of
 * those that vanished (nothing else removes one within a Run). Real time, so
 * the player sees it also in a paused game. A new Run forgets everything.
 */
export function createApoptosisTracker(): {
  update(run: object, immuneCells: readonly SeenImmuneCell[], time: number): readonly DyingImmuneCell[];
} {
  let lastRun: object | null = null;
  let seen: readonly SeenImmuneCell[] = [];
  let dying: { readonly cell: SeenImmuneCell; startedAt: number }[] = [];
  return {
    update(run, immuneCells, time) {
      if (run !== lastRun) {
        lastRun = run;
        seen = [];
        dying = [];
      }
      for (const cell of seen) {
        if (!immuneCells.some(({ id }) => id === cell.id)) dying.push({ cell, startedAt: time });
      }
      seen = immuneCells;
      for (const entry of dying) {
        // A new Immune Cell in the Slot: the old one falls apart at once instead of boiling under it.
        if (immuneCells.some(({ slotIndex }) => slotIndex === entry.cell.slotIndex)) {
          entry.startedAt = Math.min(entry.startedAt, time - APOPTOSIS_BOIL_SECONDS);
        }
      }
      dying = dying.filter(({ startedAt }) => time - startedAt < APOPTOSIS_SECONDS);
      return dying.map(({ cell, startedAt }) => ({ ...cell, age: time - startedAt }));
    },
  };
}
