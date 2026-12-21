import { Circle, Container, Graphics } from 'pixi.js';
import type { ImmuneCellTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import type { ImmuneCell, Run, Slot } from '../sim';
import { idUnit, SLOT_HIT_RADIUS } from './geometry';
import { palette } from './palette';

/**
 * Slots and Immune Cells on the battlefield (in battlefield units). Redrawn
 * every frame: there are at most a handful of Immune Cells, and they move
 * constantly. Slots are the only interactive part of the battlefield: a tap
 * selects one and opens its Slot menu (an HTML overlay: placement or a quick
 * Level up; the panel shows the details), hovering shows the range (for an
 * empty Slot, of the Immune Cell Type hovered in its menu: `slotRangePreview`).
 */
export interface ImmuneCellLayer {
  /** Drawn under the Pathogens: Slot markers, range, Immune Cells, strikes. */
  readonly container: Container;
  update(run: Run, visualTime: number): void;
  destroy(): void;
}

const SLOT_MARKER_RADIUS = 12;
const MACROPHAGE_RADIUS = 17;
/** Highlight ring around an occupied, selected or hovered Slot (fits the largest Immune Cell Type). */
const IMMUNE_CELL_RING_RADIUS = MACROPHAGE_RADIUS * 1.9;
const OUTLINE_POINTS = 48;
const PSEUDOPOD_COUNT = 4;
const LYSOSOME_COUNT = 7;
/** How long a strike's pseudopod and an Engulf's ripple stay visible, in game seconds. */
const STRIKE_SECONDS = 0.45;
/** Neutrophils are smaller than Macrophages, as in a blood smear. */
const NEUTROPHIL_RADIUS = 13;
const NEUTROPHIL_GRANULE_COUNT = 16;
/** How long the oxidative burst ring takes to expand to the splash radius and fade, in game seconds. */
const BURST_SECONDS = 0.35;
/** B Cells (lymphocytes) are the smallest Immune Cells: mostly nucleus. */
const B_CELL_RADIUS = 11;
/** How long a B Cell pulses after releasing an antibody, in game seconds. */
const ANTIBODY_RELEASE_SECONDS = 0.25;

export function createImmuneCellLayer(controller: GameController): ImmuneCellLayer {
  const container = new Container();
  const slotMarkers = new Graphics();
  const range = new Graphics();
  const bodies = new Graphics();
  const strikes = new Graphics();
  const hitAreas = new Container();
  container.addChild(slotMarkers, range, strikes, bodies, hitAreas);

  let hoveredSlotIndex: number | null = null;
  const hitTargets: Container[] = [];

  const ensureHitTargets = (slots: readonly Slot[]) => {
    while (hitTargets.length < slots.length) {
      const index = hitTargets.length;
      const target = new Container();
      target.hitArea = new Circle(0, 0, SLOT_HIT_RADIUS);
      target.on('pointertap', () => controller.tapSlot(index));
      target.on('pointerover', () => (hoveredSlotIndex = index));
      target.on('pointerout', () => {
        if (hoveredSlotIndex === index) hoveredSlotIndex = null;
      });
      hitAreas.addChild(target);
      hitTargets.push(target);
    }
  };

  return {
    container,
    update(run, visualTime) {
      ensureHitTargets(run.slots);
      const anyUnlocked = run.slots.some((slot) => slot.unlocked);
      const selectedIndex = controller.selectedSlotIndex;
      slotMarkers.clear();
      range.clear();
      bodies.clear();
      strikes.clear();

      for (const slot of run.slots) {
        const target = hitTargets[slot.index]!;
        target.position.set(slot.x, slot.y);
        const interactive = slot.unlocked && run.runEnd === null;
        target.eventMode = interactive ? 'static' : 'none';
        target.cursor = 'pointer';
        if (!interactive && hoveredSlotIndex === slot.index) hoveredSlotIndex = null;

        const selected = selectedIndex === slot.index;
        const hovered = hoveredSlotIndex === slot.index;
        if (!slot.unlocked) {
          // A faint hint of the Slots still to unlock, once the first one exists.
          if (anyUnlocked) slotMarkers.circle(slot.x, slot.y, 3).fill({ color: palette.slotMarker, alpha: 0.12 });
          continue;
        }
        drawSlotMarker(slotMarkers, slot, selected, hovered);
        if (selected || hovered) {
          const shownRange = controller.slotRangePreview(slot.index);
          if (shownRange > 0) {
            range
              .circle(slot.x, slot.y, shownRange)
              .fill({ color: palette.immuneCellRange, alpha: selected ? 0.06 : 0.035 })
              .stroke({ color: palette.immuneCellRange, alpha: selected ? 0.45 : 0.25, width: 1.2 });
          }
        }
        if (slot.immuneCell) drawImmuneCell(bodies, strikes, slot.immuneCell, run, visualTime);
      }
    },
    destroy() {
      container.destroy({ children: true });
    },
  };
}

function drawImmuneCell(bodies: Graphics, strikes: Graphics, immuneCell: ImmuneCell, run: Run, visualTime: number): void {
  const typeConfig = run.config.immuneCellTypes[immuneCell.immuneCellTypeId];
  const immuneCellTypeId: ImmuneCellTypeId = immuneCell.immuneCellTypeId;
  switch (immuneCellTypeId) {
    case 'macrophage':
      drawMacrophage(bodies, strikes, immuneCell, run.elapsedSeconds, visualTime, typeConfig.digestionSeconds ?? 0);
      return;
    case 'neutrophil':
      drawNeutrophil(bodies, strikes, immuneCell, run.elapsedSeconds, visualTime, typeConfig.splashRadius ?? 0);
      return;
    case 'bCell':
      drawBCell(bodies, immuneCell, run.elapsedSeconds, visualTime);
      return;
  }
}

function drawSlotMarker(graphics: Graphics, slot: Slot, selected: boolean, hovered: boolean): void {
  const alpha = selected ? 0.9 : hovered ? 0.6 : 0.3;
  if (slot.immuneCell) {
    if (selected || hovered) {
      graphics
        .circle(slot.x, slot.y, IMMUNE_CELL_RING_RADIUS)
        .stroke({ color: palette.slotSelected, alpha: alpha * 0.8, width: 1.5 });
    }
    return;
  }
  const color = selected ? palette.slotSelected : palette.slotMarker;
  graphics.circle(slot.x, slot.y, SLOT_MARKER_RADIUS).fill({ color, alpha: alpha * 0.12 }).stroke({ color, alpha, width: 1.2 });
  const arm = SLOT_MARKER_RADIUS * 0.4;
  graphics
    .moveTo(slot.x - arm, slot.y)
    .lineTo(slot.x + arm, slot.y)
    .moveTo(slot.x, slot.y - arm)
    .lineTo(slot.x, slot.y + arm)
    .stroke({ color, alpha, width: 1.2, cap: 'round' });
}

/**
 * Macrophage by its real morphology: a large, irregular amoeboid cell with
 * pseudopods, a kidney-like nucleus and lysosome granules, translucent and
 * always slowly reshaping. A strike reaches out with a pseudopod; an Engulf
 * leaves a ripple at the Pathogen's place; during Digestion a dark phagosome
 * (with the shrinking Pathogen remnant) sits inside the cell.
 */
function drawMacrophage(
  bodies: Graphics,
  strikes: Graphics,
  immuneCell: ImmuneCell,
  runSeconds: number,
  time: number,
  digestionTotal: number,
): void {
  const seed = immuneCell.id;
  const radius = MACROPHAGE_RADIUS * (1 + 0.03 * Math.min(immuneCell.level - 1, 10));
  // A gentle crawl around the Slot.
  const cx = immuneCell.x + Math.sin(time * 0.37 + seed) * 1.6;
  const cy = immuneCell.y + Math.cos(time * 0.29 + seed * 2) * 1.6;

  const strike = immuneCell.lastStrike;
  const strikeAge = strike ? runSeconds - strike.atSeconds : Infinity;
  const striking = strike !== null && strikeAge >= 0 && strikeAge < STRIKE_SECONDS;
  const strikeAngle = strike ? Math.atan2(strike.y - cy, strike.x - cx) : 0;
  // 0 → 1 → 0 over the strike: the pseudopod shoots out, then retracts.
  const lunge = striking ? Math.sin((strikeAge / STRIKE_SECONDS) * Math.PI) : 0;

  const pseudopods: { angle: number; extension: number }[] = [];
  for (let k = 0; k < PSEUDOPOD_COUNT; k++) {
    pseudopods.push({
      angle: idUnit(seed, 20 + k) * Math.PI * 2 + 0.35 * Math.sin(time * 0.23 + k * 1.7),
      extension: 0.3 + 0.2 * Math.sin(time * 0.6 + k * 2.1 + seed),
    });
  }
  if (striking) pseudopods.push({ angle: strikeAngle, extension: 0.55 * lunge });

  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    let r = 1 + 0.06 * Math.sin(3 * angle + time * 0.9 + seed) + 0.04 * Math.sin(5 * angle - time * 1.3 + seed * 2);
    for (const pseudopod of pseudopods) {
      const delta = Math.atan2(Math.sin(angle - pseudopod.angle), Math.cos(angle - pseudopod.angle));
      r += pseudopod.extension * Math.exp(-(delta * delta) / (2 * 0.3 * 0.3));
    }
    points.push(cx + Math.cos(angle) * r * radius, cy + Math.sin(angle) * r * radius);
  }

  if (striking && strike) {
    // A thin pseudopod reaching the Pathogen, fading as it retracts.
    const fade = 1 - strikeAge / STRIKE_SECONDS;
    const startX = cx + Math.cos(strikeAngle) * radius * 1.2;
    const startY = cy + Math.sin(strikeAngle) * radius * 1.2;
    const reach = Math.min(1, (strikeAge / STRIKE_SECONDS) * 3);
    const endX = startX + (strike.x - startX) * reach;
    const endY = startY + (strike.y - startY) * reach;
    strikes
      .moveTo(startX, startY)
      .lineTo(endX, endY)
      .stroke({ color: palette.macrophageMembrane, alpha: 0.55 * fade, width: 2.5, cap: 'round' });
    if (strike.engulf) {
      // Engulf: the pseudopods close around the Pathogen.
      strikes
        .circle(strike.x, strike.y, 6 + 10 * (strikeAge / STRIKE_SECONDS))
        .stroke({ color: palette.engulf, alpha: 0.8 * fade, width: 2 });
    }
  }

  bodies
    .circle(cx, cy, radius * 1.55)
    .fill({ color: palette.macrophage, alpha: 0.05 })
    .poly(points)
    .fill({ color: palette.macrophage, alpha: 0.3 })
    .stroke({ color: palette.macrophageMembrane, alpha: 0.8, width: 1.5 });

  // Kidney-like nucleus, off centre.
  const nucleusX = cx - radius * 0.28;
  const nucleusY = cy + radius * 0.12;
  bodies
    .ellipse(nucleusX, nucleusY, radius * 0.4, radius * 0.28)
    .fill({ color: palette.macrophageNucleus, alpha: 0.5 })
    .circle(nucleusX + radius * 0.12, nucleusY - radius * 0.2, radius * 0.14)
    .fill({ color: palette.macrophage, alpha: 0.35 });

  for (let i = 0; i < LYSOSOME_COUNT; i++) {
    const angle = idUnit(seed * 7 + i, 30) * Math.PI * 2 + Math.sin(time * 0.4 + i) * 0.3;
    const distance = (0.25 + idUnit(seed * 7 + i, 31) * 0.5) * radius;
    bodies
      .circle(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 0.9 + idUnit(i, 32) * 0.8)
      .fill({ color: palette.lysosome, alpha: 0.55 });
  }

  if (immuneCell.digestionSeconds > 0 && digestionTotal > 0) {
    // Phagosome with the Pathogen remnant, shrinking as Digestion runs out.
    const remaining = Math.min(immuneCell.digestionSeconds / digestionTotal, 1);
    const vacuoleX = cx + radius * 0.3;
    const vacuoleY = cy - radius * 0.18;
    bodies
      .circle(vacuoleX, vacuoleY, radius * (0.25 + 0.2 * remaining))
      .fill({ color: palette.phagosome, alpha: 0.65 })
      .stroke({ color: palette.macrophageMembrane, alpha: 0.5, width: 1 })
      .circle(vacuoleX, vacuoleY, radius * 0.2 * remaining)
      .fill({ color: palette.streptococcus, alpha: 0.7 * remaining });
  }
}

/**
 * Neutrophil by its real morphology: a round, smaller cell with a segmented
 * (here three-lobed) nucleus and fine granules, gently trembling. Its attack,
 * the oxidative burst, is a ring expanding to the splash radius around the
 * target, with a faint flash along the way from the cell.
 */
function drawNeutrophil(
  bodies: Graphics,
  strikes: Graphics,
  immuneCell: ImmuneCell,
  runSeconds: number,
  time: number,
  splashRadius: number,
): void {
  const seed = immuneCell.id;
  const radius = NEUTROPHIL_RADIUS * (1 + 0.03 * Math.min(immuneCell.level - 1, 10));
  const cx = immuneCell.x + Math.sin(time * 0.53 + seed) * 1.1;
  const cy = immuneCell.y + Math.cos(time * 0.47 + seed * 3) * 1.1;

  const strike = immuneCell.lastStrike;
  const burstAge = strike ? runSeconds - strike.atSeconds : Infinity;
  const bursting = strike !== null && burstAge >= 0 && burstAge < BURST_SECONDS;
  if (bursting && strike) {
    const progress = burstAge / BURST_SECONDS;
    const fade = 1 - progress;
    // Ease out: the ring shoots outward, then slows as it reaches the splash radius.
    const ringRadius = splashRadius * (0.25 + 0.75 * (1 - (1 - progress) ** 2));
    strikes
      .circle(strike.x, strike.y, ringRadius)
      .fill({ color: palette.oxidativeBurst, alpha: 0.12 * fade })
      .stroke({ color: palette.oxidativeBurst, alpha: 0.85 * fade, width: 2 })
      .circle(strike.x, strike.y, ringRadius * 0.6)
      .stroke({ color: palette.oxidativeBurst, alpha: 0.35 * fade, width: 1 });
    if (progress < 0.4) {
      const flash = 1 - progress / 0.4;
      strikes
        .moveTo(cx, cy)
        .lineTo(strike.x, strike.y)
        .stroke({ color: palette.oxidativeBurst, alpha: 0.35 * flash, width: 1.2, cap: 'round' });
    }
  }

  // A round cell whose membrane ripples only slightly; it swells a little as it bursts.
  const swell = bursting ? 0.06 * Math.sin((burstAge / BURST_SECONDS) * Math.PI) : 0;
  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    const r = 1 + swell + 0.025 * Math.sin(4 * angle + time * 1.4 + seed) + 0.02 * Math.sin(7 * angle - time * 1.9);
    points.push(cx + Math.cos(angle) * r * radius, cy + Math.sin(angle) * r * radius);
  }
  bodies
    .circle(cx, cy, radius * 1.45)
    .fill({ color: palette.neutrophil, alpha: 0.05 })
    .poly(points)
    .fill({ color: palette.neutrophil, alpha: 0.3 })
    .stroke({ color: palette.neutrophilMembrane, alpha: 0.8, width: 1.3 });

  for (let i = 0; i < NEUTROPHIL_GRANULE_COUNT; i++) {
    const angle = idUnit(seed * 11 + i, 40) * Math.PI * 2 + Math.sin(time * 0.5 + i) * 0.15;
    const distance = (0.2 + idUnit(seed * 11 + i, 41) * 0.65) * radius;
    bodies
      .circle(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 0.55 + idUnit(i, 42) * 0.35)
      .fill({ color: palette.neutrophilGranule, alpha: 0.6 });
  }

  // Three distinct nucleus lobes on a C-shaped arc, joined by thin strands.
  const arcAngle = idUnit(seed, 43) * Math.PI * 2 + Math.sin(time * 0.2 + seed) * 0.2;
  const arcX = cx - Math.cos(arcAngle) * radius * 0.2;
  const arcY = cy - Math.sin(arcAngle) * radius * 0.2;
  const lobes = [-1.05, 0, 1.05].map((offset): [number, number] => [
    arcX + Math.cos(arcAngle + offset) * radius * 0.45,
    arcY + Math.sin(arcAngle + offset) * radius * 0.45,
  ]);
  const [first, middle, last] = lobes as [[number, number], [number, number], [number, number]];
  bodies
    .moveTo(first[0], first[1])
    .lineTo(middle[0], middle[1])
    .lineTo(last[0], last[1])
    .stroke({ color: palette.neutrophilNucleus, alpha: 0.6, width: radius * 0.07, cap: 'round', join: 'round' });
  for (const [x, y] of lobes) {
    bodies.circle(x, y, radius * 0.2).fill({ color: palette.neutrophilNucleus, alpha: 0.6 });
  }
}

/**
 * B Cell by its real morphology: a small round lymphocyte whose large, dark
 * nucleus fills most of it, leaving a thin rim of pale cytoplasm. Its
 * antibodies fly as projectiles (drawn with the other projectiles); releasing
 * one makes the cell pulse briefly.
 */
function drawBCell(bodies: Graphics, immuneCell: ImmuneCell, runSeconds: number, time: number): void {
  const seed = immuneCell.id;
  const radius = B_CELL_RADIUS * (1 + 0.03 * Math.min(immuneCell.level - 1, 10));
  const cx = immuneCell.x + Math.sin(time * 0.41 + seed) * 0.9;
  const cy = immuneCell.y + Math.cos(time * 0.37 + seed * 5) * 0.9;

  const strike = immuneCell.lastStrike;
  const releaseAge = strike ? runSeconds - strike.atSeconds : Infinity;
  const pulse =
    releaseAge >= 0 && releaseAge < ANTIBODY_RELEASE_SECONDS ? Math.sin((releaseAge / ANTIBODY_RELEASE_SECONDS) * Math.PI) : 0;

  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    const r = 1 + 0.05 * pulse + 0.02 * Math.sin(3 * angle + time * 1.1 + seed) + 0.015 * Math.sin(6 * angle - time * 1.6);
    points.push(cx + Math.cos(angle) * r * radius, cy + Math.sin(angle) * r * radius);
  }
  bodies
    .circle(cx, cy, radius * 1.45)
    .fill({ color: palette.bCell, alpha: 0.05 + 0.08 * pulse })
    .poly(points)
    .fill({ color: palette.bCell, alpha: 0.35 })
    .stroke({ color: palette.bCellMembrane, alpha: 0.8, width: 1.2 });

  // The large, slightly eccentric nucleus with darker chromatin clumps.
  const nucleusAngle = idUnit(seed, 50) * Math.PI * 2;
  const nucleusX = cx + Math.cos(nucleusAngle) * radius * 0.08;
  const nucleusY = cy + Math.sin(nucleusAngle) * radius * 0.08;
  const nucleusRadius = radius * 0.74;
  bodies.circle(nucleusX, nucleusY, nucleusRadius).fill({ color: palette.bCellNucleus, alpha: 0.7 });
  for (let i = 0; i < 5; i++) {
    const angle = idUnit(seed * 13 + i, 51) * Math.PI * 2;
    const distance = idUnit(seed * 13 + i, 52) * nucleusRadius * 0.6;
    bodies
      .circle(nucleusX + Math.cos(angle) * distance, nucleusY + Math.sin(angle) * distance, nucleusRadius * (0.14 + idUnit(i, 53) * 0.1))
      .fill({ color: palette.bCellNucleus, alpha: 0.55 });
  }
  bodies
    .circle(nucleusX - nucleusRadius * 0.35, nucleusY - nucleusRadius * 0.35, nucleusRadius * 0.22)
    .fill({ color: 0xffffff, alpha: 0.12 });
}
