import { Circle, Container, Graphics } from 'pixi.js';
import type { ImmuneCellTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import type { ImmuneCell, Run, Slot } from '../sim';
import { idUnit } from './geometry';
import { palette } from './palette';

/**
 * Slots and Immune Cells on the battlefield (in battlefield units). Redrawn
 * every frame: there are at most a handful of Immune Cells, and they move
 * constantly. Slots are the only interactive part of the battlefield: a tap
 * selects one (the panel then offers placement or Levels), hovering shows the
 * range.
 */
export interface ImmuneCellLayer {
  /** Drawn under the Pathogens: Slot markers, range, Immune Cells, strikes. */
  readonly container: Container;
  update(run: Run, visualTime: number): void;
  destroy(): void;
}

/** Hit radius of a Slot, in battlefield units. */
const SLOT_HIT_RADIUS = 20;
const SLOT_MARKER_RADIUS = 12;
const MACROPHAGE_RADIUS = 17;
const OUTLINE_POINTS = 48;
const PSEUDOPOD_COUNT = 4;
const LYSOSOME_COUNT = 7;
/** How long a strike's pseudopod and an Engulf's ripple stay visible, in game seconds. */
const STRIKE_SECONDS = 0.45;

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
      target.on('pointertap', () => {
        const selected = controller.selectedSlotIndex === index;
        controller.selectSlot(selected ? null : index);
      });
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
          const shownRange = slot.immuneCell?.range ?? previewRange(run, run.unlockedImmuneCellTypes[0]);
          if (shownRange > 0) {
            range
              .circle(slot.x, slot.y, shownRange)
              .fill({ color: palette.immuneCellRange, alpha: selected ? 0.06 : 0.035 })
              .stroke({ color: palette.immuneCellRange, alpha: selected ? 0.45 : 0.25, width: 1.2 });
          }
        }
        if (slot.immuneCell) {
          const digestionTotal = run.config.immuneCellTypes[slot.immuneCell.immuneCellTypeId].digestionSeconds;
          drawMacrophage(bodies, strikes, slot.immuneCell, run.elapsedSeconds, visualTime, digestionTotal);
        }
      }
    },
    destroy() {
      container.destroy({ children: true });
    },
  };
}

function previewRange(run: Run, immuneCellTypeId: ImmuneCellTypeId | undefined): number {
  return immuneCellTypeId ? run.config.immuneCellTypes[immuneCellTypeId].range : 0;
}

function drawSlotMarker(graphics: Graphics, slot: Slot, selected: boolean, hovered: boolean): void {
  const alpha = selected ? 0.9 : hovered ? 0.6 : 0.3;
  if (slot.immuneCell) {
    if (selected || hovered) {
      graphics
        .circle(slot.x, slot.y, MACROPHAGE_RADIUS * 1.9)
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
