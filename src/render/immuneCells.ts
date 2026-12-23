import { Circle, Container, Graphics, Text, type FederatedPointerEvent } from 'pixi.js';
import type { GameController } from '../game/controller';
import {
  canDifferentiate,
  governingConfig,
  immuneCellKind,
  type ImmuneCell,
  type ImmuneCellKindId,
  type Run,
  type Slot,
} from '../sim';
import {
  APOPTOTIC_BODY_COUNT,
  BLEB_COUNT,
  NUCLEUS_FRAGMENT_EVERY,
  apoptosisBleb,
  apoptosisCell,
  apoptoticBody,
  createApoptosisTracker,
} from './apoptosis';
import { dendrites, presentationLinkPoints, presentationLinks, type DendriticCellKindId } from './antigenPresentation';
import { createDifferentiationMarkers, type DifferentiationMarker } from './differentiationMarker';
import { dashedCircleArcs, idUnit, SLOT_HIT_RADIUS } from './geometry';
import { palette } from './palette';
import { selectedLevelMark } from './selectedLevelMark';
import { slotSiteMotif, type SlotSiteMotif } from './slotSiteMotif';

function isOverCanvas(event: FederatedPointerEvent): boolean {
  const target = event.nativeEvent.target;
  return typeof HTMLCanvasElement === 'undefined' || target instanceof HTMLCanvasElement;
}

function drawDashedCircle(
  graphics: Graphics,
  x: number,
  y: number,
  radius: number,
  [dash, gap]: readonly [number, number],
  stroke: { readonly color: number; readonly alpha: number; readonly width: number },
): void {
  for (const [start, end] of dashedCircleArcs(radius, dash, gap)) {
    graphics.moveTo(x + Math.cos(start) * radius, y + Math.sin(start) * radius).arc(x, y, radius, start, end);
  }
  graphics.stroke(stroke);
}

/**
 * Slots and Immune Cells on the battlefield (in battlefield units). Redrawn
 * every frame: there are at most a handful of Immune Cells, and they move
 * constantly. Slots are the only interactive part of the battlefield: a tap
 * selects one and opens its Slot menu (an HTML overlay: placement or a quick
 * Level up; the panel shows the details), hovering shows the range (for an
 * empty Slot, of the Immune Cell Type hovered in its menu: `slotRangePreview`;
 * a hovered Differentiated Type's new range dashed: `differentiationRangePreview`).
 * Antigen Presentation has its own layer: thin wavy links from each Dendritic
 * Cell to the Immune Cells it boosts, always shown; its dotted amber reach
 * when a Dendritic Cell is selected or hovered; and, while a Dendritic Cell is
 * hovered in an empty Slot's menu, the Slots it would boost.
 */
export interface ImmuneCellLayer {
  /** Drawn under the Pathogens: Slot markers, range, Immune Cells, strikes. */
  readonly container: Container;
  /** `worldScale`: CSS pixels per battlefield unit. */
  update(run: Run, visualTime: number, worldScale: number): void;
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
/** Plasma Cells are larger than B Cells: an oval body full of antibody-making cytoplasm. */
const PLASMA_CELL_RADIUS = 13;
/** Memory B Cells are small, dense resting lymphocytes. */
const MEMORY_B_CELL_RADIUS = 9;
/** Dendritic Cells have a small body; their long dendrites make them look large. */
const DENDRITIC_CELL_RADIUS = 8;
/** The Plasmacytoid Dendritic Cell is a rounder, plumper cell with short dendrites. */
const PLASMACYTOID_DENDRITIC_CELL_RADIUS = 10;
/** How long a B Cell pulses after releasing an antibody, in game seconds. */
const ANTIBODY_RELEASE_SECONDS = 0.25;
/** Height of the Level number in the selected or hovered Immune Cell, in battlefield units (smaller for three digits, to fit inside). */
const LEVEL_MARK_SIZE = 10;
const LEVEL_MARK_SIZE_3_DIGITS = 8.5;
/** …but never below this many CSS pixels on screen, like the HTML UI (docs/design/accessibility.md). */
const LEVEL_MARK_MIN_PIXELS = 12;
/** The Level number is rasterised this many times larger and scaled down, so it stays crisp when the battlefield is zoomed. */
const LEVEL_MARK_OVERSAMPLE = 4;

/** One breath of the ring around an Immune Cell whose Differentiation choice just opened, in real seconds. */
const DIFFERENTIATION_BREATH_SECONDS = 1;

/** How a Macrophage or one of its Differentiated Types looks. */
interface MacrophageLook {
  readonly fill: number;
  readonly membrane: number;
  readonly pseudopodCount: number;
  /** Angular width of a pseudopod (smaller = sharper). */
  readonly pseudopodWidth: number;
  /** How far the pseudopods reach, relative to the radius. */
  readonly pseudopodReach: number;
  /** How much the outline wobbles (1 = the Macrophage's). */
  readonly ripple: number;
}

const macrophageLooks = {
  macrophage: {
    fill: palette.macrophage,
    membrane: palette.macrophageMembrane,
    pseudopodCount: PSEUDOPOD_COUNT,
    pseudopodWidth: 0.3,
    pseudopodReach: 1,
    ripple: 1,
  },
  // M1: hunting, so more and sharper pseudopods, and a warmer stain.
  m1Macrophage: {
    fill: palette.m1Macrophage,
    membrane: palette.m1MacrophageMembrane,
    pseudopodCount: 7,
    pseudopodWidth: 0.14,
    pseudopodReach: 1.25,
    ripple: 1,
  },
  // M2: repairing, so a smooth, round outline with only gentle bulges, and a cooler stain.
  m2Macrophage: {
    fill: palette.m2Macrophage,
    membrane: palette.m2MacrophageMembrane,
    pseudopodCount: 2,
    pseudopodWidth: 0.55,
    pseudopodReach: 0.35,
    ripple: 0.4,
  },
} as const satisfies Record<string, MacrophageLook>;

export function createImmuneCellLayer(controller: GameController): ImmuneCellLayer {
  const container = new Container();
  const differentiationMarkers = createDifferentiationMarkers();
  const motifs = new Graphics();
  const slotMarkers = new Graphics();
  const range = new Graphics();
  const presentation = new Graphics();
  // Immune Cells dying by Apoptosis, one display each, reused; under the living, so one placed in the freed Slot covers the remains.
  const apoptosisLayer = new Container();
  const apoptosisDisplays: ApoptosisDisplay[] = [];
  const apoptosisTracker = createApoptosisTracker();
  const bodies = new Graphics();
  const strikes = new Graphics();
  const hitAreas = new Container();
  // The Level of the selected Immune Cell and of the one under the pointer.
  const selectedLevelText = createLevelMarkText();
  const hoveredLevelText = createLevelMarkText();
  container.addChild(motifs, slotMarkers, range, presentation, apoptosisLayer, strikes, bodies, selectedLevelText, hoveredLevelText, hitAreas);
  // Visuals never take pointer events: only the Slot hit areas do (see createBattlefield).
  for (const visual of [motifs, slotMarkers, range, presentation, apoptosisLayer, strikes, bodies, selectedLevelText, hoveredLevelText]) visual.eventMode = 'none';
  // The Slot Site motifs only change with the Run (its layout) or the first unlocked Slot.
  let motifsDrawnFor: { run: Run; anyUnlocked: boolean } | null = null;

  let hoveredSlotIndex: number | null = null;
  const hitTargets: Container[] = [];

  const ensureHitTargets = (slots: readonly Slot[]) => {
    while (hitTargets.length < slots.length) {
      const index = hitTargets.length;
      const target = new Container();
      target.hitArea = new Circle(0, 0, SLOT_HIT_RADIUS);
      // A locked Slot only shows its Slot Site bubble; a tap on it acts like one on the empty battlefield.
      target.on('pointertap', () => {
        if (controller.run.slots[index]?.unlocked) controller.tapSlot(index);
        else controller.tapBattlefield();
      });
      target.on('pointerover', (event) => {
        // Pixi tracks pointer moves on the whole document, so a Slot under an
        // overlay (Memory Tree, Immunopedia) would still get hovered: only a
        // pointer right over the battlefield canvas counts.
        if (!isOverCanvas(event)) return;
        hoveredSlotIndex = index;
        controller.hoverSlot(index);
      });
      target.on('pointerout', () => {
        if (hoveredSlotIndex === index) hoveredSlotIndex = null;
        if (controller.hoveredSlotIndex === index) controller.hoverSlot(null);
      });
      hitAreas.addChild(target);
      hitTargets.push(target);
    }
  };

  return {
    container,
    update(run, visualTime, worldScale) {
      ensureHitTargets(run.slots);
      const dying = apoptosisTracker.update(
        run,
        run.slots.flatMap(({ index, immuneCell }) =>
          immuneCell
            ? [{ id: immuneCell.id, slotIndex: index, kind: immuneCellKind(immuneCell), x: immuneCell.x, y: immuneCell.y, level: immuneCell.level }]
            : [],
        ),
        visualTime,
      );
      while (apoptosisDisplays.length < dying.length) {
        const display = createApoptosisDisplay();
        apoptosisDisplays.push(display);
        apoptosisLayer.addChild(display.container);
      }
      apoptosisDisplays.forEach((display, i) => {
        const cell = dying[i];
        display.container.visible = cell !== undefined;
        if (cell) drawImmuneCellApoptosis(display, { ...cell, seed: cell.id }, cell.age, visualTime);
      });
      const markers = differentiationMarkers.update(
        run.runEnd === null
          ? run.slots.flatMap(({ immuneCell }) =>
              immuneCell ? [{ id: immuneCell.id, canDifferentiate: canDifferentiate(immuneCell, run.config) }] : [],
            )
          : [],
        run.elapsedSeconds,
      );
      const anyUnlocked = run.slots.some((slot) => slot.unlocked);
      const selectedIndex = controller.selectedSlotIndex;
      if (motifsDrawnFor?.run !== run || motifsDrawnFor.anyUnlocked !== anyUnlocked) {
        motifs.clear();
        // Like the hints of locked Slots, the motifs appear with the first Slot.
        if (anyUnlocked) for (const slot of run.slots) drawSlotSiteMotif(motifs, slotSiteMotif(slot, slot.slotSite), slot.unlocked);
        motifsDrawnFor = { run, anyUnlocked };
      }
      slotMarkers.clear();
      range.clear();
      presentation.clear();
      bodies.clear();
      strikes.clear();
      drawPresentation(presentation, run, controller, selectedIndex, hoveredSlotIndex, visualTime);

      for (const slot of run.slots) {
        const target = hitTargets[slot.index]!;
        target.position.set(slot.x, slot.y);
        // Locked Slots take the pointer too, for their Slot Site bubble (no cursor change, no menu).
        const interactive = anyUnlocked && run.runEnd === null;
        target.eventMode = interactive ? 'static' : 'none';
        target.cursor = slot.unlocked ? 'pointer' : 'default';
        if (!interactive && hoveredSlotIndex === slot.index) {
          hoveredSlotIndex = null;
          if (controller.hoveredSlotIndex === slot.index) controller.hoverSlot(null);
        }

        const selected = selectedIndex === slot.index;
        const hovered = hoveredSlotIndex === slot.index && slot.unlocked;
        if (!slot.unlocked) {
          // A faint hint of the Slots still to unlock, once the first one exists.
          if (anyUnlocked) slotMarkers.circle(slot.x, slot.y, 3).fill({ color: palette.slotMarker, alpha: 0.12 });
          continue;
        }
        // The marker of a freed Slot comes up as its last Immune Cell falls apart, not through it.
        const wholeness = dying.reduce((most, cell) => (cell.slotIndex === slot.index ? Math.max(most, apoptosisCell(cell.age).alpha) : most), 0);
        drawSlotMarker(slotMarkers, slot, selected, hovered, 1 - wholeness);
        if (selected || hovered) {
          const shownRange = controller.slotRangePreview(slot.index);
          if (shownRange > 0) {
            range
              .circle(slot.x, slot.y, shownRange)
              .fill({ color: palette.immuneCellRange, alpha: selected ? 0.06 : 0.035 })
              .stroke({ color: palette.immuneCellRange, alpha: selected ? 0.45 : 0.25, width: 1.2 });
          }
        }
        if (selected || hovered) {
          const reach = controller.presentationRangePreview(slot.index);
          if (reach > 0) drawPresentationReach(presentation, slot, reach, selected, visualTime);
        }
        // The range a hovered Differentiated Type would have, dashed beside the current one.
        const differentiationRange = controller.differentiationRangePreview(slot.index);
        if (differentiationRange > 0) {
          drawDashedCircle(range, slot.x, slot.y, differentiationRange, [5, 7], { color: palette.differentiationAvailable, alpha: 0.35, width: 1 });
        }
        if (slot.immuneCell) {
          drawImmuneCell(bodies, strikes, slot.immuneCell, run, visualTime);
          const marker = markers.get(slot.immuneCell.id);
          if (marker) drawDifferentiationMarker(slotMarkers, slot, marker, visualTime);
        }
      }
      updateLevelMark(selectedLevelText, run, selectedIndex, visualTime, worldScale);
      updateLevelMark(hoveredLevelText, run, hoveredSlotIndex === selectedIndex ? null : hoveredSlotIndex, visualTime, worldScale);
    },
    destroy() {
      container.destroy({ children: true });
    },
  };
}

/** A Level number, reused; white and tinted, so a colour change needs no re-render. */
function createLevelMarkText(): Text {
  const text = new Text({
    text: '',
    style: {
      fontFamily: 'system-ui, sans-serif',
      fontWeight: '500',
      fontSize: LEVEL_MARK_SIZE * LEVEL_MARK_OVERSAMPLE,
      fill: 0xffffff,
      stroke: { color: palette.statusMarkHalo, width: 2 * LEVEL_MARK_OVERSAMPLE, join: 'round' },
    },
    anchor: 0.5,
  });
  text.visible = false;
  return text;
}

/** Shows the Level of the Immune Cell in a Slot on `levelMark`; hidden for null or an empty Slot. */
function updateLevelMark(levelMark: Text, run: Run, slotIndex: number | null, visualTime: number, worldScale: number): void {
  const slot = slotIndex === null ? null : (run.slots[slotIndex] ?? null);
  const immuneCell = slot?.unlocked ? slot.immuneCell : null;
  // Gold under the same condition as the ◆ Differentiation marker.
  const differentiable = immuneCell !== null && run.runEnd === null && canDifferentiate(immuneCell, run.config);
  const mark = selectedLevelMark(immuneCell ? { immuneCell } : null, differentiable, visualTime);
  levelMark.visible = mark !== null;
  if (!mark || !immuneCell) return;
  if (levelMark.text !== mark.text) levelMark.text = mark.text;
  levelMark.tint = mark.tone === 'differentiation' ? palette.differentiationAvailable : palette.levelMark;
  levelMark.alpha = mark.alpha;
  const fittingSize = mark.text.length >= 3 ? LEVEL_MARK_SIZE_3_DIGITS : LEVEL_MARK_SIZE;
  const size = worldScale > 0 ? Math.max(fittingSize, LEVEL_MARK_MIN_PIXELS / worldScale) : fittingSize;
  levelMark.scale.set((size / LEVEL_MARK_SIZE / LEVEL_MARK_OVERSAMPLE) * mark.scale);
  levelMark.position.set(immuneCell.x, immuneCell.y);
}

function drawImmuneCell(bodies: Graphics, strikes: Graphics, immuneCell: ImmuneCell, run: Run, visualTime: number): void {
  const kindConfig = governingConfig(run.config, immuneCell);
  drawImmuneCellKind(bodies, strikes, immuneCellKind(immuneCell), immuneCell, run.elapsedSeconds, visualTime, {
    digestionSeconds: kindConfig?.digestionSeconds ?? 0,
    splashRadius: kindConfig?.splashRadius ?? 0,
  });
}

/** What drawing an Immune Cell needs from it: where it is, its seed (id), Level, and its last strike and Digestion. */
type ImmuneCellLook = Pick<ImmuneCell, 'id' | 'x' | 'y' | 'level' | 'lastStrike' | 'digestionSeconds'> & {
  /** Whether to draw the faint glow around the cell (default: yes). */
  readonly glow?: boolean;
};

/** An Immune Cell drawn on its own, outside a Run (the Immunopedia): at rest, never striking. */
export interface ImmuneCellPortrait {
  readonly kind: ImmuneCellKindId;
  readonly x: number;
  readonly y: number;
  /** Stands in for the Immune Cell's id: its lysosomes, nucleus angle and dendrites. */
  readonly seed: number;
  readonly level: number;
  /** Whether to draw the faint glow around the cell, as on the battlefield (default: yes); without it for measuring the cell. */
  readonly glow?: boolean;
}

/**
 * Draws one Immune Cell exactly as on the battlefield (same code), at rest:
 * no strike, no Digestion, nothing of the Run around it. `time` is in real
 * seconds, like the battlefield's visual time.
 */
export function drawImmuneCellPortrait(graphics: Graphics, portrait: ImmuneCellPortrait, time: number): void {
  const look: ImmuneCellLook = {
    id: portrait.seed,
    x: portrait.x,
    y: portrait.y,
    level: portrait.level,
    lastStrike: null,
    digestionSeconds: 0,
    glow: portrait.glow ?? true,
  };
  drawImmuneCellKind(graphics, graphics, portrait.kind, look, 0, time, { digestionSeconds: 0, splashRadius: 0 });
}

/** Dendritic Cells fall into larger apoptotic bodies than their small body suggests: the dendrites count too. */
const DENDRITIC_CELL_REMAINS_RADIUS = 11;
const dendriticCellKinds: ReadonlySet<ImmuneCellKindId> = new Set(['dendriticCell', 'conventionalDendriticCell', 'plasmacytoidDendriticCell']);

/** Colours and body radius (at Level 1) of each kind of Immune Cell, for the pieces it falls into. */
const cellMaterials = {
  macrophage: { radius: MACROPHAGE_RADIUS, fill: palette.macrophage, membrane: palette.macrophageMembrane, nucleus: palette.macrophageNucleus },
  m1Macrophage: { radius: MACROPHAGE_RADIUS, fill: palette.m1Macrophage, membrane: palette.m1MacrophageMembrane, nucleus: palette.macrophageNucleus },
  m2Macrophage: { radius: MACROPHAGE_RADIUS, fill: palette.m2Macrophage, membrane: palette.m2MacrophageMembrane, nucleus: palette.macrophageNucleus },
  neutrophil: { radius: NEUTROPHIL_RADIUS, fill: palette.neutrophil, membrane: palette.neutrophilMembrane, nucleus: palette.neutrophilNucleus },
  netoticNeutrophil: { radius: NEUTROPHIL_RADIUS, fill: palette.neutrophil, membrane: palette.neutrophilMembrane, nucleus: palette.neutrophilNucleus },
  degranulatingNeutrophil: { radius: NEUTROPHIL_RADIUS, fill: palette.neutrophil, membrane: palette.neutrophilMembrane, nucleus: palette.neutrophilNucleus },
  bCell: { radius: B_CELL_RADIUS, fill: palette.bCell, membrane: palette.bCellMembrane, nucleus: palette.bCellNucleus },
  plasmaCell: { radius: PLASMA_CELL_RADIUS, fill: palette.plasmaCell, membrane: palette.bCellMembrane, nucleus: palette.bCellNucleus },
  memoryBCell: { radius: MEMORY_B_CELL_RADIUS, fill: palette.memoryBCell, membrane: palette.bCellMembrane, nucleus: palette.bCellNucleus },
  dendriticCell: { radius: DENDRITIC_CELL_RADIUS, fill: palette.dendriticCell, membrane: palette.dendriticCellMembrane, nucleus: palette.dendriticCellNucleus },
  conventionalDendriticCell: { radius: DENDRITIC_CELL_RADIUS, fill: palette.dendriticCell, membrane: palette.dendriticCellMembrane, nucleus: palette.dendriticCellNucleus },
  plasmacytoidDendriticCell: { radius: PLASMACYTOID_DENDRITIC_CELL_RADIUS, fill: palette.dendriticCell, membrane: palette.dendriticCellMembrane, nucleus: palette.dendriticCellNucleus },
} as const satisfies Record<ImmuneCellKindId, { radius: number; fill: number; membrane: number; nucleus: number }>;

/** An Immune Cell dying by Apoptosis: the cell itself (shrunk and faded as a whole) and the pieces over it. */
export interface ApoptosisDisplay {
  readonly container: Container;
  readonly cell: Graphics;
  readonly pieces: Graphics;
}

export function createApoptosisDisplay(): ApoptosisDisplay {
  const container = new Container();
  const cell = new Graphics();
  const pieces = new Graphics();
  container.addChild(cell, pieces);
  return { container, cell, pieces };
}

/**
 * Draws an Immune Cell `age` real seconds into its Apoptosis (src/render/apoptosis.ts;
 * negative: still whole): it boils with blebs, shrinks, and falls apart into
 * membrane-wrapped apoptotic bodies, some with a piece of the nucleus.
 * Shared by the battlefield and the Immunopedia.
 */
export function drawImmuneCellApoptosis(display: ApoptosisDisplay, portrait: ImmuneCellPortrait, age: number, time: number): void {
  const { container, cell, pieces } = display;
  const material = cellMaterials[portrait.kind];
  const growth = 1 + 0.03 * Math.min(portrait.level - 1, 10);
  const radius = material.radius * growth;
  const remainsRadius = (dendriticCellKinds.has(portrait.kind) ? DENDRITIC_CELL_REMAINS_RADIUS : material.radius) * growth;
  const { scale, alpha } = apoptosisCell(age);
  container.position.set(portrait.x, portrait.y);
  cell.clear();
  cell.visible = alpha > 0;
  if (cell.visible) drawImmuneCellPortrait(cell, { ...portrait, x: 0, y: 0 }, time);
  cell.scale.set(scale);
  cell.alpha = alpha;

  pieces.clear();
  for (let i = 0; i < BLEB_COUNT; i++) {
    const bleb = apoptosisBleb(portrait.seed, i, age);
    // A bleb smaller than its own stroke would only be a stray dot.
    if (bleb.radius * radius < 1 || bleb.alpha <= 0) continue;
    pieces
      .circle(bleb.x * radius, bleb.y * radius, bleb.radius * radius)
      .fill({ color: material.fill, alpha: 0.45 * bleb.alpha })
      .stroke({ color: material.membrane, alpha: 0.8 * bleb.alpha, width: 1 });
  }
  for (let i = 0; i < APOPTOTIC_BODY_COUNT; i++) {
    const body = apoptoticBody(portrait.seed, i, age);
    if (body.alpha <= 0) continue;
    pieces
      .circle(body.x * remainsRadius, body.y * remainsRadius, body.radius * remainsRadius)
      .fill({ color: material.fill, alpha: 0.4 * body.alpha })
      .stroke({ color: material.membrane, alpha: 0.8 * body.alpha, width: 1.1 });
    if (i % NUCLEUS_FRAGMENT_EVERY === 0) {
      pieces.circle(body.x * remainsRadius, body.y * remainsRadius, body.radius * remainsRadius * 0.5).fill({ color: material.nucleus, alpha: 0.8 * body.alpha });
    }
  }
}

function drawImmuneCellKind(
  bodies: Graphics,
  strikes: Graphics,
  kind: ImmuneCellKindId,
  immuneCell: ImmuneCellLook,
  runSeconds: number,
  visualTime: number,
  kindConfig: { readonly digestionSeconds: number; readonly splashRadius: number },
): void {
  switch (kind) {
    case 'macrophage':
    case 'm1Macrophage':
    case 'm2Macrophage':
      drawMacrophage(bodies, strikes, immuneCell, runSeconds, visualTime, kindConfig.digestionSeconds, macrophageLooks[kind]);
      return;
    case 'neutrophil':
    case 'netoticNeutrophil':
    case 'degranulatingNeutrophil':
      drawNeutrophil(bodies, strikes, immuneCell, runSeconds, visualTime, kindConfig.splashRadius, kind);
      return;
    case 'bCell':
      drawBCell(bodies, immuneCell, runSeconds, visualTime);
      return;
    case 'plasmaCell':
      drawPlasmaCell(bodies, immuneCell, runSeconds, visualTime);
      return;
    case 'memoryBCell':
      drawMemoryBCell(bodies, immuneCell, runSeconds, visualTime);
      return;
    case 'dendriticCell':
    case 'conventionalDendriticCell':
    case 'plasmacytoidDendriticCell':
      drawDendriticCell(bodies, immuneCell, kind, visualTime);
      return;
  }
}

const INTERFERON_DOT_COUNT = 11;
/** Stroke width at the base of a dendrite, by depth (main dendrite, side branch, fork); it tapers to the tip. */
const DENDRITE_WIDTHS = [2.2, 1.4, 0.9] as const;

/**
 * Dendritic Cell by its real morphology: a small body with 5–7 long, thin,
 * branching dendrites that slowly wave, a warm amber stain distinct from the
 * Damage Type colours, and an eccentric, folded nucleus. The Conventional
 * Dendritic Cell reaches further with more branches; the Plasmacytoid one is
 * rounder with short dendrites, shedding a faint haze of fine dots (interferon).
 */
function drawDendriticCell(bodies: Graphics, immuneCell: ImmuneCellLook, kind: DendriticCellKindId, time: number): void {
  const seed = immuneCell.id;
  const plasmacytoid = kind === 'plasmacytoidDendriticCell';
  const growth = 1 + 0.03 * Math.min(immuneCell.level - 1, 10);
  const radius = (plasmacytoid ? PLASMACYTOID_DENDRITIC_CELL_RADIUS : DENDRITIC_CELL_RADIUS) * growth;
  const cx = immuneCell.x + Math.sin(time * 0.31 + seed) * 0.6;
  const cy = immuneCell.y + Math.cos(time * 0.27 + seed * 3) * 0.6;
  const processes = dendrites(kind, seed, time, radius);

  if (immuneCell.glow !== false) bodies.circle(cx, cy, radius * 2.2).fill({ color: palette.dendriticCell, alpha: 0.04 });
  if (plasmacytoid) drawInterferon(bodies, cx, cy, radius, seed, time);

  // Dendrites: a faint cytoplasm sheath under a brighter membrane line, both tapering to the tip.
  for (const dendrite of processes) {
    // The Plasmacytoid's short dendrites stay fine, so they read as dendrites, not spikes.
    const base = DENDRITE_WIDTHS[dendrite.depth] * (plasmacytoid ? 0.7 : 1);
    const points = dendrite.points;
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1]!;
      const [x1, y1] = points[i]!;
      const taper = 1 - 0.65 * (i / points.length);
      bodies
        .moveTo(cx + x0, cy + y0)
        .lineTo(cx + x1, cy + y1)
        .stroke({ color: palette.dendriticCell, alpha: 0.3, width: base * taper * 2.2, cap: 'round' })
        .moveTo(cx + x0, cy + y0)
        .lineTo(cx + x1, cy + y1)
        .stroke({ color: palette.dendriticCellMembrane, alpha: 0.75, width: base * taper * 0.8, cap: 'round' });
    }
  }

  // The body swells a little where each main dendrite leaves it (a round body for the Plasmacytoid).
  const baseAngles = processes.filter((d) => d.depth === 0).map((d) => Math.atan2(d.points[0]![1], d.points[0]![0]));
  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    let r = 1 + 0.03 * Math.sin(3 * angle + time * 0.8 + seed);
    if (!plasmacytoid) {
      for (const baseAngle of baseAngles) {
        const delta = Math.atan2(Math.sin(angle - baseAngle), Math.cos(angle - baseAngle));
        r += 0.28 * Math.exp(-(delta * delta) / (2 * 0.22 * 0.22));
      }
    }
    points.push(cx + Math.cos(angle) * r * radius, cy + Math.sin(angle) * r * radius);
  }
  bodies
    .poly(points)
    .fill({ color: palette.dendriticCell, alpha: 0.38 })
    .stroke({ color: palette.dendriticCellMembrane, alpha: 0.85, width: 1.2 });

  // Eccentric nucleus: folded (a kidney) in the Dendritic Cell, round in the Plasmacytoid.
  const nucleusAngle = idUnit(seed, 61) * Math.PI * 2;
  const nucleusX = cx + Math.cos(nucleusAngle) * radius * 0.22;
  const nucleusY = cy + Math.sin(nucleusAngle) * radius * 0.22;
  if (plasmacytoid) {
    bodies.circle(nucleusX, nucleusY, radius * 0.5).fill({ color: palette.dendriticCellNucleus, alpha: 0.6 });
  } else {
    bodies
      .ellipse(nucleusX, nucleusY, radius * 0.5, radius * 0.36)
      .fill({ color: palette.dendriticCellNucleus, alpha: 0.6 })
      .circle(nucleusX + Math.cos(nucleusAngle) * radius * 0.3, nucleusY + Math.sin(nucleusAngle) * radius * 0.3, radius * 0.2)
      .fill({ color: palette.dendriticCell, alpha: 0.45 });
  }
}

/** Interferon around a Plasmacytoid Dendritic Cell: fine dots drifting outward from it and fading, over and over. */
function drawInterferon(bodies: Graphics, cx: number, cy: number, radius: number, seed: number, time: number): void {
  for (let i = 0; i < INTERFERON_DOT_COUNT; i++) {
    // Each dot drifts out over its own few seconds, then starts again near the cell.
    const cycle = 3.5 + idUnit(seed, 80 + i) * 2;
    const progress = (time / cycle + idUnit(seed, 95 + i)) % 1;
    const angle = (i / INTERFERON_DOT_COUNT) * Math.PI * 2 + idUnit(seed, 110 + i) * 0.5 + time * 0.08;
    const distance = radius * (1.6 + 1.4 * progress);
    const alpha = 0.6 * Math.sin(progress * Math.PI);
    bodies
      .circle(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 0.75)
      .fill({ color: palette.interferon, alpha });
  }
}

/** Links start just outside the Dendritic Cell body. */
const PRESENTATION_LINK_START_GAP = DENDRITIC_CELL_RADIUS * 1.3;
/** Links stop short of the boosted Immune Cell's body. */
const PRESENTATION_LINK_END_GAP = 15;

/**
 * Antigen Presentation on the battlefield: a thin, translucent, gently wavy
 * link (like a stretched dendrite) from each Dendritic Cell to every Immune
 * Cell it boosts, brighter for a selected or hovered Dendritic Cell; and while
 * a Dendritic Cell is hovered in an empty Slot's menu, the Slots it would
 * boost ringed in amber, with links to them.
 */
function drawPresentation(
  graphics: Graphics,
  run: Run,
  controller: GameController,
  selectedIndex: number | null,
  hoveredIndex: number | null,
  time: number,
): void {
  const link = (fromIndex: number, toIndex: number, alpha: number, width: number) => {
    const from = run.slots[fromIndex]!;
    const to = run.slots[toIndex]!;
    const points = presentationLinkPoints(from, to, {
      seed: fromIndex * 8 + toIndex,
      time,
      startGap: PRESENTATION_LINK_START_GAP,
      endGap: PRESENTATION_LINK_END_GAP,
    });
    if (points.length < 2) return;
    graphics.moveTo(points[0]![0], points[0]![1]);
    for (const [x, y] of points.slice(1)) graphics.lineTo(x, y);
    graphics.stroke({ color: palette.dendriticCellMembrane, alpha, width, cap: 'round', join: 'round' });
    const [endX, endY] = points.at(-1)!;
    graphics.circle(endX, endY, width * 1.1).fill({ color: palette.dendriticCellMembrane, alpha: alpha * 1.2 });
  };

  for (const { fromSlotIndex, toSlotIndex } of presentationLinks(run)) {
    const focused = fromSlotIndex === selectedIndex || fromSlotIndex === hoveredIndex;
    link(fromSlotIndex, toSlotIndex, focused ? 0.5 : 0.22, focused ? 1.2 : 1);
  }

  const menuIndex = controller.slotMenuSlotIndex;
  if (menuIndex === null) return;
  for (const index of controller.presentationPreviewSlotIndices()) {
    const slot = run.slots[index]!;
    const breath = 0.5 + 0.5 * Math.sin(time * 3);
    graphics
      .circle(slot.x, slot.y, IMMUNE_CELL_RING_RADIUS * 0.85)
      .fill({ color: palette.dendriticCell, alpha: 0.06 })
      .stroke({ color: palette.dendriticCell, alpha: 0.5 + 0.25 * breath, width: 1.6 });
    link(menuIndex, index, 0.4, 1.1);
  }
}

/**
 * The reach of Antigen Presentation around a Slot: a ring of fine amber dots
 * (not the solid ring of an attack range: a Dendritic Cell never attacks),
 * slowly turning, over a faint amber wash.
 */
function drawPresentationReach(graphics: Graphics, slot: Slot, reach: number, selected: boolean, time: number): void {
  graphics.circle(slot.x, slot.y, reach).fill({ color: palette.dendriticCell, alpha: selected ? 0.05 : 0.03 });
  const dots = Math.round((2 * Math.PI * reach) / 7);
  const turn = time * 0.05;
  for (let i = 0; i < dots; i++) {
    const angle = (i / dots) * Math.PI * 2 + turn;
    graphics.circle(slot.x + Math.cos(angle) * reach, slot.y + Math.sin(angle) * reach, 1);
  }
  graphics.fill({ color: palette.dendriticCell, alpha: selected ? 0.7 : 0.45 });
}

/**
 * An Immune Cell whose Differentiation choice is open: a small, quiet diamond
 * badge (the same mark as in the UI) for as long as the choice stays open,
 * and for a few seconds after it opens a breathing ring that fades out.
 */
function drawDifferentiationMarker(graphics: Graphics, slot: Slot, marker: DifferentiationMarker, time: number): void {
  if (marker.ring > 0) {
    const breath = 0.5 + 0.5 * Math.sin((time / DIFFERENTIATION_BREATH_SECONDS) * Math.PI * 2);
    graphics
      .circle(slot.x, slot.y, IMMUNE_CELL_RING_RADIUS * (0.94 + 0.08 * breath))
      .stroke({ color: palette.differentiationAvailable, alpha: marker.ring * (0.35 + 0.45 * breath), width: 1.6 });
  }
  // Diamond badge at the upper right of the ring.
  const bx = slot.x + IMMUNE_CELL_RING_RADIUS * Math.SQRT1_2;
  const by = slot.y - IMMUNE_CELL_RING_RADIUS * Math.SQRT1_2;
  const size = 3.4;
  graphics
    .poly([bx, by - size, bx + size, by, bx, by + size, bx - size, by])
    .fill({ color: palette.differentiationAvailable, alpha: 0.45 })
    .stroke({ color: palette.differentiationAvailable, alpha: 0.85, width: 1 });
}

/** Half the width of a Slot Site vessel (Blood Vessel, Lymph Duct). */
const VESSEL_HALF_WIDTH = 3.6;

/**
 * A Slot Site motif, faint enough to stay behind Immune Cells and Antigen
 * Presentation links; dimmer still under a locked Slot. A vessel is a band
 * between two thin walls (a Lymph Duct paler, more translucent, with valves);
 * a Lymphoid Follicle a ring of dots.
 */
function drawSlotSiteMotif(graphics: Graphics, motif: SlotSiteMotif, unlocked: boolean): void {
  const dim = unlocked ? 1 : 0.55;
  if (motif.shape === 'dots') {
    for (const dot of motif.dots) graphics.circle(dot.x, dot.y, dot.radius).fill({ color: palette.lymphoidFollicle, alpha: 0.2 * dim });
    return;
  }
  const duct = motif.valves.length > 0;
  const color = duct ? palette.lymphDuct : palette.bloodVessel;
  const line = motif.centreline;
  const polyline = (points: readonly { x: number; y: number }[]) => {
    graphics.moveTo(points[0]!.x, points[0]!.y);
    for (const point of points.slice(1)) graphics.lineTo(point.x, point.y);
  };
  polyline(line);
  graphics.stroke({ color, alpha: (duct ? 0.05 : 0.1) * dim, width: VESSEL_HALF_WIDTH * 2, cap: 'round', join: 'round' });
  // The walls: the centreline moved sideways by half the width, along its normal at each point.
  for (const side of [-1, 1]) {
    polyline(
      line.map((point, i) => {
        const prev = line[Math.max(0, i - 1)]!;
        const next = line[Math.min(line.length - 1, i + 1)]!;
        const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
        return { x: point.x - Math.sin(angle) * VESSEL_HALF_WIDTH * side, y: point.y + Math.cos(angle) * VESSEL_HALF_WIDTH * side };
      }),
    );
    graphics.stroke({ color, alpha: (duct ? 0.2 : 0.22) * dim, width: 0.9, cap: 'round', join: 'round' });
  }
  // Valves: two flaps from the walls meeting downstream, like a "V" inside the duct.
  for (const valve of motif.valves) {
    const ax = Math.cos(valve.angle);
    const ay = Math.sin(valve.angle);
    const tip = { x: valve.x + ax * 2.4, y: valve.y + ay * 2.4 };
    for (const side of [-1, 1]) {
      graphics
        .moveTo(valve.x - ay * VESSEL_HALF_WIDTH * side - ax * 1.6, valve.y + ax * VESSEL_HALF_WIDTH * side - ay * 1.6)
        .lineTo(tip.x, tip.y);
    }
    graphics.stroke({ color: palette.lymphDuctValve, alpha: 0.32 * dim, width: 0.9, cap: 'round' });
  }
}

function drawSlotMarker(graphics: Graphics, slot: Slot, selected: boolean, hovered: boolean, visibility: number): void {
  const alpha = (selected ? 0.9 : hovered ? 0.6 : 0.3) * visibility;
  if (slot.immuneCell) {
    if (selected || hovered) {
      // Dashed and still, so it never reads as the solid, breathing ring of an open Differentiation choice.
      drawDashedCircle(graphics, slot.x, slot.y, IMMUNE_CELL_RING_RADIUS, [7, 5], { color: palette.slotSelected, alpha: alpha * 0.8, width: 1.5 });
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
  immuneCell: ImmuneCellLook,
  runSeconds: number,
  time: number,
  digestionTotal: number,
  look: MacrophageLook,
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

  const pseudopods: { angle: number; extension: number; width: number }[] = [];
  for (let k = 0; k < look.pseudopodCount; k++) {
    // Spread around the cell with some jitter, so many pseudopods don't bunch up.
    const base = ((k + idUnit(seed, 20 + k) * 0.7) / look.pseudopodCount) * Math.PI * 2;
    pseudopods.push({
      angle: base + 0.35 * Math.sin(time * 0.23 + k * 1.7),
      extension: look.pseudopodReach * (0.3 + 0.2 * Math.sin(time * 0.6 + k * 2.1 + seed)),
      width: look.pseudopodWidth,
    });
  }
  if (striking) pseudopods.push({ angle: strikeAngle, extension: 0.55 * lunge, width: 0.3 });

  const points: number[] = [];
  // Pointier outlines need more points to stay smooth.
  const outlinePoints = OUTLINE_POINTS * 2;
  for (let i = 0; i < outlinePoints; i++) {
    const angle = (i / outlinePoints) * Math.PI * 2;
    let r =
      1 + look.ripple * (0.06 * Math.sin(3 * angle + time * 0.9 + seed) + 0.04 * Math.sin(5 * angle - time * 1.3 + seed * 2));
    for (const pseudopod of pseudopods) {
      const delta = Math.atan2(Math.sin(angle - pseudopod.angle), Math.cos(angle - pseudopod.angle));
      r += pseudopod.extension * Math.exp(-(delta * delta) / (2 * pseudopod.width * pseudopod.width));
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
      .stroke({ color: look.membrane, alpha: 0.55 * fade, width: 2.5, cap: 'round' });
    if (strike.engulf) {
      // Engulf: the pseudopods close around the Pathogen.
      strikes
        .circle(strike.x, strike.y, 6 + 10 * (strikeAge / STRIKE_SECONDS))
        .stroke({ color: palette.engulf, alpha: 0.8 * fade, width: 2 });
    }
  }

  if (immuneCell.glow !== false) bodies.circle(cx, cy, radius * 1.55).fill({ color: look.fill, alpha: 0.05 });
  bodies
    .poly(points)
    .fill({ color: look.fill, alpha: 0.3 })
    .stroke({ color: look.membrane, alpha: 0.8, width: 1.5 });

  // Kidney-like nucleus, off centre.
  const nucleusX = cx - radius * 0.28;
  const nucleusY = cy + radius * 0.12;
  bodies
    .ellipse(nucleusX, nucleusY, radius * 0.4, radius * 0.28)
    .fill({ color: palette.macrophageNucleus, alpha: 0.5 })
    .circle(nucleusX + radius * 0.12, nucleusY - radius * 0.2, radius * 0.14)
    .fill({ color: look.fill, alpha: 0.35 });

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
      .stroke({ color: look.membrane, alpha: 0.5, width: 1 })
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
  immuneCell: ImmuneCellLook,
  runSeconds: number,
  time: number,
  splashRadius: number,
  kind: 'neutrophil' | 'netoticNeutrophil' | 'degranulatingNeutrophil',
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

  if (kind === 'netoticNeutrophil') drawTrailingFibres(bodies, cx, cy, radius, seed, time);

  // A round cell whose membrane ripples only slightly; it swells a little as it bursts.
  const swell = bursting ? 0.06 * Math.sin((burstAge / BURST_SECONDS) * Math.PI) : 0;
  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    const r = 1 + swell + 0.025 * Math.sin(4 * angle + time * 1.4 + seed) + 0.02 * Math.sin(7 * angle - time * 1.9);
    points.push(cx + Math.cos(angle) * r * radius, cy + Math.sin(angle) * r * radius);
  }
  if (immuneCell.glow !== false) bodies.circle(cx, cy, radius * 1.45).fill({ color: palette.neutrophil, alpha: 0.05 });
  bodies
    .poly(points)
    .fill({ color: palette.neutrophil, alpha: 0.3 })
    .stroke({ color: palette.neutrophilMembrane, alpha: 0.8, width: 1.3 });

  // A Degranulating Neutrophil is packed with more, larger and brighter granules.
  const degranulating = kind === 'degranulatingNeutrophil';
  const granuleCount = degranulating ? NEUTROPHIL_GRANULE_COUNT * 2 : NEUTROPHIL_GRANULE_COUNT;
  for (let i = 0; i < granuleCount; i++) {
    const angle = idUnit(seed * 11 + i, 40) * Math.PI * 2 + Math.sin(time * 0.5 + i) * 0.15;
    const distance = (0.2 + idUnit(seed * 11 + i, 41) * 0.7) * radius;
    const size = (0.55 + idUnit(i, 42) * 0.35) * (degranulating ? 1.35 : 1);
    bodies
      .circle(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, size)
      .fill(
        degranulating
          ? { color: palette.degranulationGranule, alpha: 0.85 }
          : { color: palette.neutrophilGranule, alpha: 0.6 },
      );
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
 * A NETotic Neutrophil trails a few loose chromatin fibres from its body,
 * slowly swaying, like the strands of the NETs it lays.
 */
function drawTrailingFibres(bodies: Graphics, cx: number, cy: number, radius: number, seed: number, time: number): void {
  const fibreCount = 4;
  for (let i = 0; i < fibreCount; i++) {
    const angle = ((i + idUnit(seed, 70 + i) * 0.6) / fibreCount) * Math.PI * 2 + Math.sin(time * 0.3 + i) * 0.15;
    const length = radius * (0.9 + 0.5 * idUnit(seed, 75 + i));
    const sway = Math.sin(time * 0.9 + i * 1.9 + seed) * 0.35;
    const startX = cx + Math.cos(angle) * radius * 0.85;
    const startY = cy + Math.sin(angle) * radius * 0.85;
    const endAngle = angle + sway;
    const endX = startX + Math.cos(endAngle) * length;
    const endY = startY + Math.sin(endAngle) * length;
    const bend = angle + Math.PI / 2;
    const controlX = (startX + endX) / 2 + Math.cos(bend) * length * 0.25 * Math.sin(time * 0.7 + i);
    const controlY = (startY + endY) / 2 + Math.sin(bend) * length * 0.25 * Math.sin(time * 0.7 + i);
    bodies
      .moveTo(startX, startY)
      .quadraticCurveTo(controlX, controlY, endX, endY)
      .stroke({ color: palette.netFibre, alpha: 0.55, width: 0.8, cap: 'round' });
    bodies.circle(endX, endY, 0.8).fill({ color: palette.netFibre, alpha: 0.6 });
  }
}

/**
 * B Cell by its real morphology: a small round lymphocyte whose large, dark
 * nucleus fills most of it, leaving a thin rim of pale cytoplasm. Its
 * antibodies fly as projectiles (drawn with the other projectiles); releasing
 * one makes the cell pulse briefly.
 */
function drawBCell(bodies: Graphics, immuneCell: ImmuneCellLook, runSeconds: number, time: number): void {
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
  if (immuneCell.glow !== false) bodies.circle(cx, cy, radius * 1.45).fill({ color: palette.bCell, alpha: 0.05 + 0.08 * pulse });
  bodies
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


/** How much a B Cell kind pulses right after releasing antibodies (0–1). */
function antibodyReleasePulse(immuneCell: ImmuneCellLook, runSeconds: number): number {
  const strike = immuneCell.lastStrike;
  const age = strike ? runSeconds - strike.atSeconds : Infinity;
  return age >= 0 && age < ANTIBODY_RELEASE_SECONDS ? Math.sin((age / ANTIBODY_RELEASE_SECONDS) * Math.PI) : 0;
}

/**
 * Plasma Cell by its real morphology: a larger, oval cell with an eccentric
 * round nucleus at one end whose chromatin sits in clumps around its rim (the
 * "cartwheel" or clock-face pattern), and a pale halo (the Golgi) beside it.
 */
function drawPlasmaCell(bodies: Graphics, immuneCell: ImmuneCellLook, runSeconds: number, time: number): void {
  const seed = immuneCell.id;
  const radius = PLASMA_CELL_RADIUS * (1 + 0.03 * Math.min(immuneCell.level - 1, 10));
  const cx = immuneCell.x + Math.sin(time * 0.35 + seed) * 0.9;
  const cy = immuneCell.y + Math.cos(time * 0.31 + seed * 5) * 0.9;
  const pulse = antibodyReleasePulse(immuneCell, runSeconds);
  // The long axis of the oval, slowly turning a little.
  const axis = idUnit(seed, 54) * Math.PI * 2 + Math.sin(time * 0.15 + seed) * 0.15;
  const cos = Math.cos(axis);
  const sin = Math.sin(axis);
  const at = (along: number, across: number): [number, number] => [cx + cos * along - sin * across, cy + sin * along + cos * across];

  const points: number[] = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
    const r = 1 + 0.05 * pulse + 0.02 * Math.sin(3 * angle + time * 1.1 + seed);
    points.push(...at(Math.cos(angle) * radius * 1.3 * r, Math.sin(angle) * radius * 0.92 * r));
  }
  const [glowX, glowY] = at(0, 0);
  if (immuneCell.glow !== false) {
    bodies.ellipse(glowX, glowY, radius * 1.7, radius * 1.7).fill({ color: palette.plasmaCell, alpha: 0.04 + 0.08 * pulse });
  }
  bodies
    .poly(points)
    .fill({ color: palette.plasmaCell, alpha: 0.35 })
    .stroke({ color: palette.bCellMembrane, alpha: 0.8, width: 1.2 });

  // Golgi halo towards the middle, then the eccentric nucleus at one end.
  const [haloX, haloY] = at(-radius * 0.3, 0);
  bodies.circle(haloX, haloY, radius * 0.42).fill({ color: palette.plasmaCellHalo, alpha: 0.25 });
  const [nucleusX, nucleusY] = at(radius * 0.54, 0);
  const nucleusRadius = radius * 0.62;
  bodies
    .circle(nucleusX, nucleusY, nucleusRadius)
    .fill({ color: palette.bCellNucleus, alpha: 0.22 })
    .stroke({ color: palette.bCellNucleus, alpha: 0.8, width: 0.9 });
  // Cartwheel: chromatin clumps evenly around the rim, one in the middle.
  const spokes = 7;
  for (let i = 0; i < spokes; i++) {
    const angle = (i / spokes) * Math.PI * 2 + axis;
    bodies
      .circle(nucleusX + Math.cos(angle) * nucleusRadius * 0.68, nucleusY + Math.sin(angle) * nucleusRadius * 0.68, nucleusRadius * 0.19)
      .fill({ color: palette.bCellNucleus, alpha: 0.95 });
  }
  bodies.circle(nucleusX, nucleusY, nucleusRadius * 0.2).fill({ color: palette.bCellNucleus, alpha: 0.95 });
}

/**
 * Memory B Cell: a small, dense resting lymphocyte, its nucleus filling almost
 * all of it, with a thin ring around it (the long-lived cell standing by).
 */
function drawMemoryBCell(bodies: Graphics, immuneCell: ImmuneCellLook, runSeconds: number, time: number): void {
  const seed = immuneCell.id;
  const radius = MEMORY_B_CELL_RADIUS * (1 + 0.03 * Math.min(immuneCell.level - 1, 10));
  const cx = immuneCell.x + Math.sin(time * 0.33 + seed) * 0.6;
  const cy = immuneCell.y + Math.cos(time * 0.29 + seed * 5) * 0.6;
  const pulse = antibodyReleasePulse(immuneCell, runSeconds);

  bodies
    .circle(cx, cy, radius * 1.7)
    .stroke({ color: palette.bCellMembrane, alpha: 0.35 + 0.3 * pulse, width: 0.8 })
    .circle(cx, cy, radius * (1 + 0.05 * pulse))
    .fill({ color: palette.memoryBCell, alpha: 0.55 })
    .stroke({ color: palette.bCellMembrane, alpha: 0.9, width: 1.2 });
  const nucleusRadius = radius * 0.82;
  bodies.circle(cx, cy, nucleusRadius).fill({ color: palette.bCellNucleus, alpha: 0.85 });
  for (let i = 0; i < 6; i++) {
    const angle = idUnit(seed * 17 + i, 55) * Math.PI * 2;
    const distance = idUnit(seed * 17 + i, 56) * nucleusRadius * 0.6;
    bodies
      .circle(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, nucleusRadius * 0.16)
      .fill({ color: palette.memoryBCellChromatin, alpha: 0.6 });
  }
  bodies
    .circle(cx - nucleusRadius * 0.35, cy - nucleusRadius * 0.35, nucleusRadius * 0.2)
    .fill({ color: 0xffffff, alpha: 0.12 });
}
