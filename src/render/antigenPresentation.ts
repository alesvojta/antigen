// Pure helpers for drawing Antigen Presentation (no Pixi), so they can be unit-tested.
import { idUnit } from './geometry';
import { antigenPresentationBonus, immuneCellKind, isSupportKind, presentedSlotIndices, type Run } from '../sim';

/** A link drawn from a Dendritic Cell to an Immune Cell its Antigen Presentation boosts. */
export interface PresentationLink {
  readonly fromSlotIndex: number;
  readonly toSlotIndex: number;
}

/**
 * Which Dendritic Cell boosts which fighting Immune Cell now, in Slot order.
 * Dendritic Cells never stack, so where reaches overlap only the strongest
 * one (or each of the equally strong ones) is linked.
 */
export function presentationLinks(run: Pick<Run, 'slots'>): PresentationLink[] {
  const links: PresentationLink[] = [];
  for (const slot of run.slots) {
    const presentation = slot.immuneCell?.antigenPresentation;
    if (!presentation) continue;
    for (const index of presentedSlotIndices(run, slot.index)) {
      const target = run.slots[index]?.immuneCell;
      if (!target || isSupportKind(immuneCellKind(target))) continue;
      if (presentation.damageBonus < antigenPresentationBonus(run, index)) continue;
      links.push({ fromSlotIndex: slot.index, toSlotIndex: index });
    }
  }
  return links;
}

export type DendriticCellKindId = 'dendriticCell' | 'conventionalDendriticCell' | 'plasmacytoidDendriticCell';

/** How a Dendritic Cell kind's dendrites grow. */
interface DendriteLook {
  /** Main dendrites around the body (5–7). */
  readonly count: number;
  /** How far a main dendrite reaches from the centre, relative to the body radius. */
  readonly reach: number;
  /** Side branches per main dendrite (fractional: some get one more). */
  readonly branches: number;
  /** Whether each side branch forks once more at its tip. */
  readonly subBranches: boolean;
}

const dendriteLooks: Record<DendriticCellKindId, DendriteLook> = {
  dendriticCell: { count: 6, reach: 2.9, branches: 1, subBranches: false },
  // Presents harder: longer, more branched dendrites that sample more of the tissue.
  conventionalDendriticCell: { count: 7, reach: 3.7, branches: 2, subBranches: true },
  // Rounder lymphoid-like cell: short dendrites, only every other one forked.
  plasmacytoidDendriticCell: { count: 5, reach: 1.7, branches: 0.5, subBranches: false },
};

/** One dendrite or branch as a polyline from its base (relative to the cell centre), and how deep it branches off. */
export interface Dendrite {
  /** 0 = a main dendrite from the body, 1 = its side branch, 2 = a fork of that branch. */
  readonly depth: 0 | 1 | 2;
  readonly points: readonly (readonly [number, number])[];
}

const DENDRITE_SEGMENTS = 6;
const BRANCH_SEGMENTS = 4;

/**
 * A curved polyline from `start` in direction `angle`, `length` long, bending
 * by `bend` radians along the way and swaying with `sway` radians (more toward the tip).
 */
function curve(start: readonly [number, number], angle: number, length: number, bend: number, sway: number, segments: number) {
  const points: [number, number][] = [[start[0], start[1]]];
  let [x, y] = start;
  for (let i = 1; i <= segments; i++) {
    const s = i / segments;
    const heading = angle + bend * s + sway * s * s;
    x += Math.cos(heading) * (length / segments);
    y += Math.sin(heading) * (length / segments);
    points.push([x, y]);
  }
  return points;
}

/**
 * The dendrites of a Dendritic Cell kind around its centre (stylised
 * microscopy): 5–7 long, thin, branched processes from a small body that
 * slowly wave. Stable per `seed` (e.g. the Immune Cell id); `time` in seconds.
 */
export function dendrites(kind: DendriticCellKindId, seed: number, time: number, radius: number): Dendrite[] {
  const look = dendriteLooks[kind];
  const result: Dendrite[] = [];
  for (let k = 0; k < look.count; k++) {
    const angle = ((k + (idUnit(seed, 10 + k) - 0.5) * 0.6) / look.count) * Math.PI * 2;
    const length = radius * (look.reach - 0.8) * (0.85 + 0.3 * idUnit(seed, 20 + k));
    const bend = (idUnit(seed, 30 + k) - 0.5) * 0.8;
    const sway = 0.28 * Math.sin(time * 0.55 + k * 1.9 + seed);
    const main = curve([Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8], angle, length, bend, sway, DENDRITE_SEGMENTS);
    result.push({ depth: 0, points: main });

    const branchCount = Math.floor(look.branches + (look.branches % 1 > 0 && k % 2 === 0 ? 1 : 0));
    for (let b = 0; b < branchCount; b++) {
      // Branch off the outer half of the dendrite, alternating sides.
      const at = Math.min(DENDRITE_SEGMENTS - 1, Math.round(DENDRITE_SEGMENTS * (0.45 + 0.3 * ((b + idUnit(seed, 40 + k * 3 + b)) / branchCount))));
      const base = main[at]!;
      const prev = main[at - 1]!;
      const heading = Math.atan2(base[1] - prev[1], base[0] - prev[0]);
      const side = (b + k) % 2 === 0 ? 1 : -1;
      const branchLength = length * (0.35 + 0.15 * idUnit(seed, 50 + k * 3 + b));
      const branchSway = 0.35 * Math.sin(time * 0.7 + k + b * 2.3 + seed * 2);
      const branch = curve(base, heading + side * 0.65, branchLength, side * 0.2, branchSway, BRANCH_SEGMENTS);
      result.push({ depth: 1, points: branch });
      if (look.subBranches) {
        const fork = branch[BRANCH_SEGMENTS - 1]!;
        const forkPrev = branch[BRANCH_SEGMENTS - 2]!;
        const forkHeading = Math.atan2(fork[1] - forkPrev[1], fork[0] - forkPrev[0]);
        result.push({ depth: 2, points: curve(fork, forkHeading - side * 0.6, branchLength * 0.5, 0, branchSway * 0.5, 2) });
      }
    }
  }
  return result;
}

const LINK_SEGMENTS = 14;

/**
 * The link from a Dendritic Cell to an Immune Cell it boosts, as a polyline:
 * from `startGap` off the Dendritic Cell's centre to `endGap` short of the
 * Immune Cell's, gently wavy like a stretched dendrite (two slow waves along
 * it, fading out at both ends), swaying over `time` (seconds). Stable per `seed`.
 */
export function presentationLinkPoints(
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  options: { readonly seed: number; readonly time: number; readonly startGap: number; readonly endGap: number },
): [number, number][] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= options.startGap + options.endGap) return [];
  const ux = dx / distance;
  const uy = dy / distance;
  const length = distance - options.startGap - options.endGap;
  const phase = idUnit(options.seed, 90) * Math.PI * 2;
  const amplitude = Math.min(3.5, length * 0.05);
  const points: [number, number][] = [];
  for (let i = 0; i <= LINK_SEGMENTS; i++) {
    const s = i / LINK_SEGMENTS;
    const along = options.startGap + length * s;
    const wave = Math.sin(s * Math.PI * 2 + phase + options.time * 0.6) * Math.sin(s * Math.PI) * amplitude;
    points.push([from.x + ux * along - uy * wave, from.y + uy * along + ux * wave]);
  }
  return points;
}
