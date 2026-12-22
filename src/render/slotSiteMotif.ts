// Pure geometry of the Slot Site motifs under the Slots (no Pixi), so it can be unit-tested.
import type { SlotSiteId } from '../data/config';
import { idUnit } from './geometry';

/** Farthest a motif reaches from its Slot centre, in battlefield units: well short of half the gap to the next Slot. */
export const SLOT_SITE_MOTIF_REACH = 30;
/** Half the length of a vessel's centreline (along the line from the Lymph Node). */
const TUBE_HALF_LENGTH = 27;
/** How far the ends of a vessel bend sideways. */
const TUBE_BEND = 7;
const TUBE_SAMPLES = 13;
/** Where the valves of a Lymph Duct sit along its centreline (−1 … 1, 0 = the Slot). */
const VALVE_POSITIONS = [-0.62, 0.62] as const;
const FOLLICLE_DOT_COUNT = 11;
const FOLLICLE_RING_RADIUS = 21;

export interface MotifPoint {
  readonly x: number;
  readonly y: number;
}

/** A Blood Vessel or Lymph Duct: a short bent tube behind the Slot. */
export interface TubeMotif {
  readonly shape: 'tube';
  readonly centreline: readonly MotifPoint[];
  /** Lymph Duct only: small valves across the tube, each at a point with the tube's direction there (radians). */
  readonly valves: readonly (MotifPoint & { readonly angle: number })[];
}

/** A Lymphoid Follicle: a ring of small dots (a cluster of cells) around the Slot. */
export interface DotsMotif {
  readonly shape: 'dots';
  readonly dots: readonly (MotifPoint & { readonly radius: number })[];
}

export type SlotSiteMotif = TubeMotif | DotsMotif;

/**
 * The faint background motif of a Slot's Slot Site (GLOSSARY: Slot Site), in
 * battlefield units: Blood Vessel and Lymph Duct share a short tube that runs
 * through the Slot away from the Lymph Node and bends at its ends (to one side
 * or the other, by Slot), the Lymph Duct with valves; a Lymphoid Follicle is a
 * ring of dots. The shapes tell them apart, not only the colours. Stable per Slot.
 */
export function slotSiteMotif(slot: { readonly index: number; readonly x: number; readonly y: number }, slotSite: SlotSiteId): SlotSiteMotif {
  if (slotSite === 'lymphoidFollicle') return follicle(slot);
  const length = Math.hypot(slot.x, slot.y);
  // Along the line from the Lymph Node (u) and across it (n); straight up for a Slot at the centre.
  const ux = length > 0 ? slot.x / length : 0;
  const uy = length > 0 ? slot.y / length : -1;
  const nx = -uy;
  const ny = ux;
  const bend = (slot.index % 2 === 0 ? 1 : -1) * TUBE_BEND;
  const at = (s: number): MotifPoint => {
    const side = bend * s * s;
    return { x: slot.x + ux * TUBE_HALF_LENGTH * s + nx * side, y: slot.y + uy * TUBE_HALF_LENGTH * s + ny * side };
  };
  const centreline = Array.from({ length: TUBE_SAMPLES }, (_, i) => at(-1 + (2 * i) / (TUBE_SAMPLES - 1)));
  const valves =
    slotSite === 'lymphDuct'
      ? VALVE_POSITIONS.map((s) => {
          // Direction of the centreline at s: d/ds of `at`.
          const dx = ux * TUBE_HALF_LENGTH + nx * 2 * bend * s;
          const dy = uy * TUBE_HALF_LENGTH + ny * 2 * bend * s;
          return { ...at(s), angle: Math.atan2(dy, dx) };
        })
      : [];
  return { shape: 'tube', centreline, valves };
}

function follicle(slot: { readonly index: number; readonly x: number; readonly y: number }): DotsMotif {
  const dots = Array.from({ length: FOLLICLE_DOT_COUNT }, (_, i) => {
    const angle = ((i + idUnit(slot.index, i) * 0.5) / FOLLICLE_DOT_COUNT) * Math.PI * 2;
    const ringRadius = FOLLICLE_RING_RADIUS + (idUnit(slot.index, i + 50) - 0.5) * 5;
    return {
      x: slot.x + Math.cos(angle) * ringRadius,
      y: slot.y + Math.sin(angle) * ringRadius,
      radius: 1.8 + idUnit(slot.index, i + 100) * 1.2,
    };
  });
  return { shape: 'dots', dots };
}
