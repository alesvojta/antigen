import { Application, Container, Graphics, GraphicsContext } from 'pixi.js';
import type { BossConfig, PathogenTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import type { AbilityId } from '../data/config';
import { tissueRepair, type LymphNode, type Net, type Pathogen, type Projectile, type Run } from '../sim';
import { createImmuneCellLayer } from './immuneCells';
import { battlefieldTransform, cocciChainLength, idUnit, lerpColor, netOpacity, netStrands } from './geometry';
import { abilityEffectIntensity, inflammationGlow } from './abilityEffects';
import { bossHpBar } from './bossHpBar';
import { statusMarkRim, statusMarks } from './statusMarks';
import { cocciChainLengths, pathogenShape, schistosomaShape, shapeBounds, type PathogenShape } from './pathogenShapes';
import { drawLymphNodeBody } from './lymphNode';
import {
  BurstThinning,
  MAX_BURST_DROPLETS,
  burstColors,
  burstDroplet,
  burstDropletCount,
  burstRing,
  burstSeconds,
  type BurstDroplet,
  type BurstPathogen,
  type BurstRing,
} from './pathogenBursts';
import { palette } from './palette';

/**
 * PixiJS battlefield renderer. Reads the current Run every frame (via the
 * controller's frame callback) and draws it; never mutates it (ADR 0001).
 * Entities are diffed by id into pooled display objects; shapes that repeat
 * (cocci chains, projectiles) share one GraphicsContext each.
 */
export interface BattlefieldRenderer {
  destroy(): void;
}

const SLIDE_DEBRIS_COUNT = 140;
const VIGNETTE_RINGS = 28;
/** Fever's warm edge: as many rings as the vignette, from this share of the shorter side outwards. */
const FEVER_EDGE_INNER = 0.3;
/** Fever's edge at its strongest (outermost ring). */
const FEVER_EDGE_ALPHA = 0.2;
/** Inflammation's glow: soft rings out to this multiple of the body's radius… */
const INFLAMMATION_GLOW_REACH = 1.8;
const INFLAMMATION_GLOW_RINGS = 6;
/** …at most this opaque next to the body. */
const INFLAMMATION_GLOW_ALPHA = 0.34;
/** Occupied Slots glow around this radius (about an Immune Cell's body). */
const INFLAMMATION_SLOT_RADIUS = 17;
/** Redraw the HP ring only when HP changes by more than this fraction. */
const HP_RING_EPSILON = 0.002;
/** Knots on the Slow ring (the net strand around a slowed Pathogen). */
const SLOW_KNOT_COUNT = 6;
/** Antibodies stuck on the rim of an Opsonized Pathogen. */
const OPSONIZATION_MARK_COUNT = 3;
const DEGRANULATION_DROPLET_COUNT = 3;
/** Every status mark sits on a dark outline this much wider than its strokes (world units). */
const STATUS_MARK_HALO = 1.8;
/** Memory B Cell antibodies (high affinity) fly a little larger than other antibodies. */
const MEMORY_B_CELL_ANTIBODY_SCALE = 1.4;
/** Tissue Repair: "+" particles rising around the Lymph Node, each living this long (real seconds). */
const TISSUE_REPAIR_PARTICLE_SECONDS = 2.4;
const TISSUE_REPAIR_PARTICLE_COUNT = 3;
/** Schistosoma undulates at this rate (radians of its ripple per real second). */
const SCHISTOSOMA_UNDULATION_SPEED = 0.9;
/** Its surface pulses at this rate (radians per real second) while it regenerates. */
const SCHISTOSOMA_PULSE_SPEED = 3.2;
/** The boss HP bar sits this far above the boss's drawn outline. */
const BOSS_HP_BAR_GAP = 6;
/** The shared burst ring is drawn at this radius with a hairline stroke and scaled, so its stroke grows with the Pathogen. */
const BURST_RING_BASE_RADIUS = 10;
const BURST_RING_WIDTH = 1;

interface PathogenDisplay {
  readonly root: Container;
  readonly body: Graphics;
  /** A boss's body, redrawn every frame (it undulates and pulses); hidden for other Pathogens. */
  readonly animatedBody: Graphics;
  readonly hpBar: Graphics;
  /**
   * The status marks, in the mark layer above every Pathogen body (so a swarm's
   * neighbours never cover them), following the Pathogen; hidden when it has none.
   */
  readonly marks: Container;
  /** Knotted ring of net strand around the rim while the Pathogen is slowed (shared context per rim). */
  readonly slowMark: Graphics;
  /** Antibody Ys on the rim while the Pathogen is Opsonized (shared context per rim). */
  readonly opsonizationMarks: Graphics;
  /** Droplets just off the rim while the Pathogen suffers Degranulation (shared context per rim). */
  readonly degranulationDroplets: Graphics;
  id: number;
  lastHp: number;
  lastMaxHp: number;
  /** Frame stamp of the last frame this display was matched to a Pathogen. */
  seenFrame: number;
  baseRotation: number;
  wobblePhase: number;
  /** What the Pathogen was, for its burst when it is destroyed. */
  pathogenTypeId: PathogenTypeId;
  radius: number;
  boss: boolean;
}

/**
 * The burst of a destroyed Pathogen (src/render/pathogenBursts.ts): droplets and
 * a faint membrane ring, all sharing two contexts and moved by transforms only.
 */
interface BurstDisplay {
  readonly root: Container;
  readonly ring: Graphics;
  readonly droplets: readonly Graphics[];
  readonly pathogen: { id: number; radius: number; boss: boolean };
  dropletCount: number;
  /** Run time (`elapsedSeconds`) of the destruction. */
  startSeconds: number;
}

interface ProjectileDisplay {
  readonly graphics: Graphics;
  seenFrame: number;
}

export async function createBattlefield(
  container: HTMLElement,
  controller: GameController,
): Promise<BattlefieldRenderer> {
  const app = new Application();
  await app.init({
    resizeTo: container,
    background: palette.slideBackground,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
    // The controller's frame loop drives rendering; no second ticker loop.
    autoStart: false,
    sharedTicker: false,
  });
  app.ticker.stop();
  container.appendChild(app.canvas);

  const background = new Graphics();
  const feverEdge = new Graphics();
  const inflammationCue = new Graphics();
  const world = new Container();
  const slide = drawSlide(controller.run.config.battlefield.radius);
  const rangeRing = new Graphics();
  const lymphNodeBody = new Graphics();
  const tissueRepairCue = new Graphics();
  const hpRing = new Graphics();
  const immuneCellLayer = createImmuneCellLayer(controller);
  const netLayer = new Graphics();
  const pathogenLayer = new Container();
  // Bursts lie over the Pathogen bodies (a neighbour never hides one) but under the status marks.
  const burstLayer = new Container();
  const markLayer = new Container();
  const projectileLayer = new Container();
  world.addChild(
    slide,
    rangeRing,
    inflammationCue,
    lymphNodeBody,
    tissueRepairCue,
    hpRing,
    immuneCellLayer.container,
    netLayer,
    pathogenLayer,
    burstLayer,
    markLayer,
    projectileLayer,
  );
  // Fever's edge lies on the background, under every battlefield entity.
  app.stage.addChild(background, feverEdge, world);
  // Only the Slot hit areas take pointer events. The stage is 'static', and Pixi
  // hit-tests every descendant of an interactive parent, so a visual drawn over a
  // Slot (a NET, a Pathogen, a projectile) would otherwise win the hit test and
  // turn a tap on the Immune Cell under it into a tap on the empty battlefield.
  const decorations = [background, feverEdge, inflammationCue, slide, rangeRing, lymphNodeBody, tissueRepairCue, hpRing, netLayer, pathogenLayer, burstLayer, markLayer, projectileLayer];
  for (const decoration of decorations) decoration.eventMode = 'none';
  // A tap on the battlefield outside any Slot clears the selection and closes the Slot menu (Slot taps bubble here too).
  app.stage.eventMode = 'static';
  app.stage.hitArea = app.screen;
  app.stage.on('pointertap', (event) => {
    if (event.target === app.stage) controller.tapBattlefield();
  });

  const pathogenContexts = createPathogenContexts();
  const projectileContexts = createProjectileContexts();
  const markContexts = createStatusMarkContexts();
  const burstDropletContext = new GraphicsContext().circle(0, 0, 1).fill(0xffffff);
  const burstRingContext = new GraphicsContext()
    .circle(0, 0, BURST_RING_BASE_RADIUS)
    .stroke({ color: 0xffffff, width: BURST_RING_WIDTH });

  const pathogenDisplays = new Map<number, PathogenDisplay>();
  const pathogenPool: PathogenDisplay[] = [];
  const projectileDisplays = new Map<number, ProjectileDisplay>();
  const projectilePool: ProjectileDisplay[] = [];
  const activeBursts: BurstDisplay[] = [];
  const burstPool: BurstDisplay[] = [];
  const burstThinning = new BurstThinning();
  const burstDropletState: BurstDroplet = { x: 0, y: 0, scale: 0, alpha: 0 };
  const burstRingState: BurstRing = { radius: 0, alpha: 0 };

  let frame = 0;
  let visualTime = 0;
  let lastWidth = -1;
  let lastHeight = -1;
  let lastRange = -1;
  let lastHpFraction = -1;
  let lastMaxHp = -1;
  let lastRun: Run | null = null;

  const layout = (run: Run) => {
    const { width, height } = app.screen;
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    const transform = battlefieldTransform(width, height, run.config.battlefield.radius);
    world.position.set(transform.x, transform.y);
    world.scale.set(transform.scale);
    drawBackground(background, width, height);
    drawFeverEdge(feverEdge, width, height);
  };

  const updateLymphNode = (lymphNode: LymphNode) => {
    drawLymphNodeBody(lymphNodeBody.clear(), lymphNode.radius, visualTime);
    if (lymphNode.range !== lastRange) {
      lastRange = lymphNode.range;
      rangeRing
        .clear()
        .circle(0, 0, lymphNode.range)
        .fill({ color: palette.lymphNodeRange, alpha: 0.03 })
        .stroke({ color: palette.lymphNodeRange, alpha: 0.22, width: 1.5 });
    }
    const hpFraction = lymphNode.maxHp > 0 ? lymphNode.hp / lymphNode.maxHp : 0;
    if (Math.abs(hpFraction - lastHpFraction) > HP_RING_EPSILON || lymphNode.maxHp !== lastMaxHp) {
      lastHpFraction = hpFraction;
      lastMaxHp = lymphNode.maxHp;
      drawHpRing(hpRing, lymphNode.radius + 7, hpFraction);
    }
  };

  const acquirePathogenDisplay = (pathogen: Pathogen): PathogenDisplay => {
    const display = pathogenPool.pop() ?? createPathogenDisplay();
    display.id = pathogen.id;
    const typeConfig = lastRun!.config.pathogenTypes[pathogen.pathogenTypeId];
    // The rim of the marks depends only on the Pathogen Type, so the shared contexts are set once.
    const rim = statusMarkRim(typeConfig.radius);
    display.slowMark.context = markContexts.slow(rim);
    display.opsonizationMarks.context = markContexts.opsonization(rim);
    display.degranulationDroplets.context = markContexts.degranulation(rim);
    display.marks.visible = false;
    const isBoss = typeConfig.boss !== undefined;
    display.body.context = shapeFor(pathogen, pathogenContexts);
    display.body.visible = !isBoss;
    display.animatedBody.visible = isBoss;
    display.animatedBody.context.clear();
    display.body.tint = 0xffffff;
    display.animatedBody.tint = 0xffffff;
    display.hpBar.clear();
    display.hpBar.visible = false;
    display.lastHp = pathogen.maxHp;
    display.lastMaxHp = pathogen.maxHp;
    display.baseRotation = idUnit(pathogen.id, 1) * Math.PI * 2;
    display.wobblePhase = idUnit(pathogen.id, 2) * Math.PI * 2;
    display.pathogenTypeId = pathogen.pathogenTypeId;
    display.radius = typeConfig.radius;
    display.boss = isBoss;
    display.root.visible = true;
    pathogenLayer.addChild(display.root);
    markLayer.addChild(display.marks);
    return display;
  };

  const startBurst = (display: PathogenDisplay, nowSeconds: number) => {
    const pathogen: BurstPathogen = display;
    if (!burstThinning.admit(pathogen, nowSeconds, activeBursts.length)) return;
    const burst = burstPool.pop() ?? createBurstDisplay(burstDropletContext, burstRingContext);
    burst.pathogen.id = display.id;
    burst.pathogen.radius = display.radius;
    burst.pathogen.boss = display.boss;
    burst.dropletCount = burstDropletCount(burst.pathogen);
    burst.startSeconds = nowSeconds;
    const colors = burstColors[display.pathogenTypeId];
    burst.ring.tint = colors.ring;
    for (let d = 0; d < MAX_BURST_DROPLETS; d++) {
      const droplet = burst.droplets[d]!;
      droplet.tint = colors.droplet;
      droplet.visible = d < burst.dropletCount;
    }
    burst.root.position.copyFrom(display.root.position);
    burstLayer.addChild(burst.root);
    activeBursts.push(burst);
  };

  const releaseBurst = (index: number) => {
    const burst = activeBursts[index]!;
    activeBursts[index] = activeBursts[activeBursts.length - 1]!;
    activeBursts.pop();
    burstLayer.removeChild(burst.root);
    burstPool.push(burst);
  };

  const updateBursts = (nowSeconds: number) => {
    for (let i = activeBursts.length - 1; i >= 0; i--) {
      const burst = activeBursts[i]!;
      const age = nowSeconds - burst.startSeconds;
      if (age >= burstSeconds(burst.pathogen) || age < 0) {
        releaseBurst(i);
        continue;
      }
      burstRing(burst.pathogen, age, burstRingState);
      burst.ring.visible = burstRingState.alpha > 0;
      burst.ring.scale.set(burstRingState.radius / BURST_RING_BASE_RADIUS);
      burst.ring.alpha = burstRingState.alpha;
      for (let d = 0; d < burst.dropletCount; d++) {
        burstDroplet(burst.pathogen, d, age, burstDropletState);
        const droplet = burst.droplets[d]!;
        droplet.position.set(burstDropletState.x, burstDropletState.y);
        droplet.scale.set(burstDropletState.scale);
        droplet.alpha = burstDropletState.alpha;
      }
    }
  };

  /**
   * Diffs the Pathogens into their displays. The simulation removes a Pathogen
   * only when it is destroyed, so one missing within the same Run bursts
   * (`destroyedAtSeconds`); `null` drops displays silently (a new Run).
   */
  const updatePathogens = (
    pathogens: readonly Pathogen[],
    typeConfigs: Run['config']['pathogenTypes'],
    destroyedAtSeconds: number | null,
  ) => {
    for (const pathogen of pathogens) {
      let display = pathogenDisplays.get(pathogen.id);
      if (!display) {
        display = acquirePathogenDisplay(pathogen);
        pathogenDisplays.set(pathogen.id, display);
      }
      display.seenFrame = frame;
      display.root.position.set(pathogen.x, pathogen.y);
      updateStatusMarks(display, pathogen, visualTime);
      const boss = typeConfigs[pathogen.pathogenTypeId].boss;
      if (boss) {
        updateBoss(display, pathogen, boss, typeConfigs[pathogen.pathogenTypeId].radius, visualTime);
      } else {
        const wobble = pathogen.inContact ? 0.6 : 0.25;
        display.body.rotation = display.baseRotation + Math.sin(visualTime * 0.8 + display.wobblePhase) * wobble;
      }

      if (pathogen.hp !== display.lastHp || pathogen.maxHp !== display.lastMaxHp) {
        display.lastHp = pathogen.hp;
        display.lastMaxHp = pathogen.maxHp;
        const missing = 1 - Math.max(pathogen.hp, 0) / pathogen.maxHp;
        const damaged = missing > 0;
        display.body.tint = damaged ? lerpColor(0xffffff, palette.pathogenDamaged, missing) : 0xffffff;
        display.animatedBody.tint = display.body.tint;
        // A boss has its own HP bar, drawn every frame.
        if (!boss) {
          display.hpBar.visible = damaged;
          if (damaged) drawPathogenHpBar(display.hpBar, typeConfigs[pathogen.pathogenTypeId].radius, 1 - missing);
        }
      }
    }
    for (const [id, display] of pathogenDisplays) {
      if (display.seenFrame === frame) continue;
      if (destroyedAtSeconds !== null) startBurst(display, destroyedAtSeconds);
      pathogenDisplays.delete(id);
      pathogenLayer.removeChild(display.root);
      markLayer.removeChild(display.marks);
      pathogenPool.push(display);
    }
  };

  const updateProjectiles = (projectiles: readonly Projectile[]) => {
    for (const projectile of projectiles) {
      let display = projectileDisplays.get(projectile.id);
      if (!display) {
        display = projectilePool.pop() ?? { graphics: new Graphics(), seenFrame: 0 };
        display.graphics.context = projectileShapeFor(projectile, projectileContexts);
        display.graphics.scale.set(projectile.source === 'memoryBCell' ? MEMORY_B_CELL_ANTIBODY_SCALE : 1);
        projectileLayer.addChild(display.graphics);
        projectileDisplays.set(projectile.id, display);
      }
      display.seenFrame = frame;
      display.graphics.position.set(projectile.x, projectile.y);
      // Point along the flight: toward the target (Pathogens are updated first).
      const target = pathogenDisplays.get(projectile.targetId)?.root.position;
      if (target) display.graphics.rotation = Math.atan2(target.y - projectile.y, target.x - projectile.x);
    }
    for (const [id, display] of projectileDisplays) {
      if (display.seenFrame === frame) continue;
      projectileDisplays.delete(id);
      projectileLayer.removeChild(display.graphics);
      projectilePool.push(display);
    }
  };

  const clearEntities = () => {
    frame++;
    updatePathogens([], lastRun!.config.pathogenTypes, null);
    updateProjectiles([]);
    for (let i = activeBursts.length - 1; i >= 0; i--) releaseBurst(i);
    burstThinning.reset();
  };

  const unsubscribe = controller.onFrame((run, realSeconds) => {
    if (run !== lastRun) {
      // New Run: drop every display from the previous one (ids restart).
      if (lastRun) clearEntities();
      lastRun = run;
    }
    frame++;
    visualTime += realSeconds;
    layout(run);
    updateLymphNode(run.lymphNode);
    drawTissueRepairCue(tissueRepairCue, run.lymphNode.radius, tissueRepair(run) > 0 && run.runEnd === null, visualTime);
    feverEdge.alpha = effectIntensity(run, 'fever');
    feverEdge.visible = feverEdge.alpha > 0;
    drawInflammationCue(inflammationCue, run, inflammationGlow(effectIntensity(run, 'inflammation'), visualTime));
    immuneCellLayer.update(run, visualTime);
    drawNets(netLayer, run.nets);
    updatePathogens(run.pathogens, run.config.pathogenTypes, run.elapsedSeconds);
    // Game time: bursts freeze while paused and speed up with the game, like the oxidative burst.
    updateBursts(run.elapsedSeconds);
    updateProjectiles(run.projectiles);
    app.render();
  });

  return {
    destroy() {
      unsubscribe();
      // Pooled and live displays share contexts: destroy them without their
      // contexts first, then the shared contexts, then the app.
      const pathogenRoots = [...pathogenDisplays.values(), ...pathogenPool].flatMap((d) => [d.root, d.marks]);
      for (const root of pathogenRoots) root.destroy({ children: true });
      const projectileGraphics = [...projectileDisplays.values(), ...projectilePool].map((d) => d.graphics);
      for (const graphics of projectileGraphics) graphics.destroy();
      for (const burst of [...activeBursts, ...burstPool]) burst.root.destroy({ children: true });
      burstDropletContext.destroy();
      burstRingContext.destroy();
      for (const context of pathogenContexts.cocci.values()) context.destroy();
      pathogenContexts.influenza.destroy();
      pathogenContexts.candida.destroy();
      pathogenContexts.candidaSpore.destroy();
      pathogenContexts.schistosoma.destroy();
      projectileContexts.neutral.destroy();
      projectileContexts.antibody.destroy();
      markContexts.destroy();
      immuneCellLayer.destroy();
      app.destroy(true, { children: true });
    },
  };
}

function createBurstDisplay(dropletContext: GraphicsContext, ringContext: GraphicsContext): BurstDisplay {
  const root = new Container();
  const ring = new Graphics(ringContext);
  const droplets = Array.from({ length: MAX_BURST_DROPLETS }, () => new Graphics(dropletContext));
  root.addChild(ring, ...droplets);
  return { root, ring, droplets, pathogen: { id: 0, radius: 0, boss: false }, dropletCount: 0, startSeconds: 0 };
}

function createPathogenDisplay(): PathogenDisplay {
  const root = new Container();
  const body = new Graphics();
  const animatedBody = new Graphics();
  animatedBody.visible = false;
  const hpBar = new Graphics();
  root.addChild(body, animatedBody, hpBar);
  const marks = new Container();
  const slowMark = new Graphics();
  const opsonizationMarks = new Graphics();
  const degranulationDroplets = new Graphics();
  // Ys on top: they reach over the Slow ring and between the droplets.
  marks.addChild(slowMark, degranulationDroplets, opsonizationMarks);
  return {
    root,
    body,
    animatedBody,
    hpBar,
    marks,
    slowMark,
    opsonizationMarks,
    degranulationDroplets,
    id: 0,
    lastHp: 0,
    lastMaxHp: 0,
    seenFrame: 0,
    baseRotation: 0,
    wobblePhase: 0,
    pathogenTypeId: 'streptococcus',
    radius: 0,
    boss: false,
  };
}

/** Shared shape contexts, one per Pathogen Type (Streptococcus: one per chain length). */
interface PathogenContexts {
  readonly cocci: Map<number, GraphicsContext>;
  readonly influenza: GraphicsContext;
  readonly candida: GraphicsContext;
  readonly candidaSpore: GraphicsContext;
  /** Unused while Schistosoma is a boss (bosses are redrawn every frame), kept so every Pathogen Type has a shape. */
  readonly schistosoma: GraphicsContext;
}

function createPathogenContexts(): PathogenContexts {
  return {
    cocci: new Map(cocciChainLengths.map((length) => [length, shapeContext(pathogenShape('streptococcus', length))])),
    influenza: shapeContext(pathogenShape('influenza')),
    candida: shapeContext(pathogenShape('candida')),
    candidaSpore: shapeContext(pathogenShape('candidaSpore')),
    schistosoma: shapeContext(pathogenShape('schistosoma')),
  };
}

/** Shape context for a Pathogen: each Pathogen Type has its own silhouette, not just its own colour. */
function shapeFor(pathogen: Pathogen, contexts: PathogenContexts): GraphicsContext {
  const pathogenTypeId: PathogenTypeId = pathogen.pathogenTypeId;
  switch (pathogenTypeId) {
    case 'streptococcus':
      return contexts.cocci.get(cocciChainLength(pathogen.id))!;
    case 'influenza':
      return contexts.influenza;
    case 'candida':
      return contexts.candida;
    case 'candidaSpore':
      return contexts.candidaSpore;
    case 'schistosoma':
      return contexts.schistosoma;
  }
}

/** Draws shape data (shared with the legend icons) into a GraphicsContext, step by step in order. */
function shapeContext(shape: PathogenShape): GraphicsContext {
  return drawShape(new GraphicsContext(), shape);
}

function drawShape(context: GraphicsContext, shape: PathogenShape): GraphicsContext {
  for (const primitive of shape) {
    switch (primitive.kind) {
      case 'circle':
        context.circle(primitive.x, primitive.y, primitive.radius);
        break;
      case 'ellipse':
        context.ellipse(primitive.x, primitive.y, primitive.radiusX, primitive.radiusY);
        break;
      case 'line':
        context.moveTo(primitive.x1, primitive.y1).lineTo(primitive.x2, primitive.y2);
        break;
      case 'polygon':
        context.poly([...primitive.points]);
        break;
    }
    if (primitive.kind !== 'line' && primitive.fill) context.fill(primitive.fill);
    if (primitive.stroke) context.stroke(primitive.stroke);
  }
  return context;
}

/** Shared projectile shapes: the Lymph Node's Neutral shots and the B Cell's antibodies. */
interface ProjectileContexts {
  readonly neutral: GraphicsContext;
  readonly antibody: GraphicsContext;
}

function createProjectileContexts(): ProjectileContexts {
  return { neutral: createNeutralProjectileContext(), antibody: createAntibodyContext() };
}

/** Shape context for a projectile, by who fired it. */
function projectileShapeFor(projectile: Projectile, contexts: ProjectileContexts): GraphicsContext {
  const immuneCellTypeId = projectile.immuneCellTypeId;
  switch (immuneCellTypeId) {
    case null:
    case 'macrophage':
    case 'neutrophil':
      return contexts.neutral;
    case 'bCell':
      return contexts.antibody;
  }
}

function createNeutralProjectileContext(): GraphicsContext {
  return new GraphicsContext()
    .circle(0, 0, 6)
    .fill({ color: palette.projectileGlow, alpha: 0.12 })
    .circle(0, 0, 3.5)
    .fill({ color: palette.projectileGlow, alpha: 0.3 })
    .circle(0, 0, 1.8)
    .fill({ color: palette.projectileNeutral, alpha: 1 });
}

/**
 * An antibody: a Y whose two arms (the antigen-binding ends) lead along the
 * local x axis, the direction of flight, with its stem trailing behind.
 */
function createAntibodyContext(): GraphicsContext {
  const context = new GraphicsContext().circle(0, 0, 6).fill({ color: palette.antibody, alpha: 0.1 });
  drawY(context, 0, 0, 1, 0, 4.5, 1.3);
  return context;
}

/**
 * A Y shape with its fork at (x, y): two arms spreading along the unit
 * direction (ux, uy) and the stem pointing the other way, scaled by `length`.
 * Shared by antibodies in flight and those stuck on Opsonized Pathogens.
 */
function drawY(
  context: GraphicsContext,
  x: number,
  y: number,
  ux: number,
  uy: number,
  length: number,
  width: number,
  color: number = palette.antibody,
  alpha = 0.95,
): void {
  const spread = 0.6;
  const cos = Math.cos(spread);
  const sin = Math.sin(spread);
  // The arms, rotated ± spread from the direction (ux, uy).
  const arm1 = [ux * cos - uy * sin, ux * sin + uy * cos] as const;
  const arm2 = [ux * cos + uy * sin, -ux * sin + uy * cos] as const;
  const armLength = length * 0.6;
  context
    .moveTo(x - ux * length * 0.55, y - uy * length * 0.55)
    .lineTo(x, y)
    .moveTo(x + arm1[0] * armLength, y + arm1[1] * armLength)
    .lineTo(x, y)
    .lineTo(x + arm2[0] * armLength, y + arm2[1] * armLength)
    .stroke({ color, alpha, width, cap: 'round', join: 'round' });
}

/**
 * The status marks follow the Pathogen in their own layer above every
 * Pathogen body, so neighbours in a swarm never cover them. Each status has
 * its own shape (a knotted ring, antibody Ys, droplets), so they read without
 * colour too; each turns slowly and fades out as its status runs out.
 */
function updateStatusMarks(display: PathogenDisplay, pathogen: Pathogen, time: number): void {
  const marks = statusMarks(pathogen);
  display.marks.visible = marks.slow !== null || marks.opsonization !== null || marks.degranulation !== null;
  if (!display.marks.visible) return;
  display.marks.position.set(pathogen.x, pathogen.y);
  showMark(display.slowMark, marks.slow, display.baseRotation + time * 0.4);
  showMark(display.opsonizationMarks, marks.opsonization, display.baseRotation - time * 0.3);
  showMark(display.degranulationDroplets, marks.degranulation, display.baseRotation + time * 0.5);
  if (marks.degranulation) display.degranulationDroplets.scale.set(1 + 0.06 * Math.sin(time * 4 + display.wobblePhase));
}

function showMark(graphics: Graphics, mark: { readonly alpha: number } | null, rotation: number): void {
  graphics.visible = mark !== null;
  if (!mark) return;
  graphics.alpha = mark.alpha;
  graphics.rotation = rotation;
}

/**
 * Shared status mark contexts, one per rim radius (a few Pathogen Types), drawn
 * at their real size so every mark has the same bold stroke whatever its Pathogen.
 */
interface StatusMarkContexts {
  slow(rimRadius: number): GraphicsContext;
  opsonization(rimRadius: number): GraphicsContext;
  degranulation(rimRadius: number): GraphicsContext;
  destroy(): void;
}

function createStatusMarkContexts(): StatusMarkContexts {
  const caches: Map<number, GraphicsContext>[] = [];
  const cached = (draw: (rimRadius: number) => GraphicsContext) => {
    const cache = new Map<number, GraphicsContext>();
    caches.push(cache);
    return (rimRadius: number) => {
      let context = cache.get(rimRadius);
      if (!context) cache.set(rimRadius, (context = draw(rimRadius)));
      return context;
    };
  };
  return {
    slow: cached(createSlowMarkContext),
    opsonization: cached(createOpsonizationContext),
    degranulation: cached(createDegranulationContext),
    destroy() {
      for (const cache of caches) for (const context of cache.values()) context.destroy();
    },
  };
}

/** A slowed Pathogen: a ring of net strand just outside its rim, with knots along it. */
function createSlowMarkContext(rimRadius: number): GraphicsContext {
  const r = rimRadius + 0.8;
  const width = 1.1;
  const knot = 1.4;
  const context = new GraphicsContext();
  const knots = Array.from({ length: SLOW_KNOT_COUNT }, (_, i) => (i / SLOW_KNOT_COUNT) * Math.PI * 2);
  context.circle(0, 0, r).stroke({ color: palette.statusMarkHalo, alpha: 0.7, width: width + STATUS_MARK_HALO });
  for (const angle of knots) context.circle(Math.cos(angle) * r, Math.sin(angle) * r, knot + STATUS_MARK_HALO / 2).fill({ color: palette.statusMarkHalo, alpha: 0.7 });
  context.circle(0, 0, r).stroke({ color: palette.slowNet, alpha: 0.9, width });
  for (const angle of knots) context.circle(Math.cos(angle) * r, Math.sin(angle) * r, knot).fill({ color: palette.slowNet, alpha: 1 });
  return context;
}

/**
 * An Opsonized Pathogen carries antibody Ys on its rim, arms gripping the
 * surface and stems pointing outward.
 */
function createOpsonizationContext(rimRadius: number): GraphicsContext {
  const context = new GraphicsContext();
  const length = 4.2;
  const width = 1.4;
  const fork = rimRadius + 3.2;
  for (const [color, alpha, strokeWidth] of [
    [palette.statusMarkHalo, 0.75, width + STATUS_MARK_HALO],
    [palette.antibody, 1, width],
  ] as const) {
    for (let i = 0; i < OPSONIZATION_MARK_COUNT; i++) {
      const angle = (i / OPSONIZATION_MARK_COUNT) * Math.PI * 2;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      drawY(context, ux * fork, uy * fork, -ux, -uy, length, strokeWidth, color, alpha);
    }
  }
  return context;
}

/**
 * A Pathogen suffering Degranulation sheds droplets (a dot with a smaller one
 * trailing outward) just off its rim, between where the Opsonization Ys sit.
 */
function createDegranulationContext(rimRadius: number): GraphicsContext {
  const context = new GraphicsContext();
  const r = rimRadius + 2.4;
  for (let i = 0; i < DEGRANULATION_DROPLET_COUNT; i++) {
    const angle = ((i + 0.5) / DEGRANULATION_DROPLET_COUNT) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    context
      .circle(ux * r, uy * r, 2 + STATUS_MARK_HALO / 2)
      .fill({ color: palette.statusMarkHalo, alpha: 0.7 })
      .circle(ux * (r + 2.9), uy * (r + 2.9), 1 + STATUS_MARK_HALO / 2)
      .fill({ color: palette.statusMarkHalo, alpha: 0.6 })
      .circle(ux * r, uy * r, 2)
      .fill({ color: palette.degranulation, alpha: 1 })
      .circle(ux * (r + 2.9), uy * (r + 2.9), 1)
      .fill({ color: palette.degranulation, alpha: 0.85 });
  }
  return context;
}

/**
 * NETs as translucent fibrous meshes on the battlefield (under the
 * Pathogens): irregular, slightly sagging strands crossing within the NET's
 * radius, with a faint fill, fading in when laid and out over the last second.
 */
function drawNets(graphics: Graphics, nets: readonly Net[]): void {
  graphics.clear();
  for (const net of nets) {
    const opacity = netOpacity(net);
    if (opacity <= 0) continue;
    graphics.circle(net.x, net.y, net.radius).fill({ color: palette.netFibre, alpha: 0.05 * opacity });
    for (const [index, [x1, y1, x2, y2]] of netStrands(net.id, net.radius).entries()) {
      // Each strand wavers sideways in a loose S, so the mesh looks like fibres, not sticks.
      const sag = (0.5 + idUnit(net.id, 140 + index)) * net.radius * 0.22 * (index % 2 === 0 ? 1 : -1);
      const length = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = (-(y2 - y1) / length) * sag;
      const ny = ((x2 - x1) / length) * sag;
      graphics
        .moveTo(net.x + x1, net.y + y1)
        .bezierCurveTo(
          net.x + x1 + (x2 - x1) / 3 + nx,
          net.y + y1 + (y2 - y1) / 3 + ny,
          net.x + x1 + ((x2 - x1) * 2) / 3 - nx,
          net.y + y1 + ((y2 - y1) * 2) / 3 - ny,
          net.x + x2,
          net.y + y2,
        )
        .stroke({ color: palette.netFibre, alpha: 0.38 * opacity, width: 0.8, cap: 'round' });
    }
  }
}

/** 0–1 on-screen strength of a lasting Ability's effect now (0 after Run End). */
function effectIntensity(run: Run, abilityId: Exclude<AbilityId, 'vaccination'>): number {
  if (run.runEnd) return 0;
  const ability = run.abilities.find((a) => a.abilityId === abilityId);
  return ability ? abilityEffectIntensity(ability.effectSecondsLeft, run.config.abilities[abilityId].durationSeconds) : 0;
}

/**
 * Inflammation: soft reddish rings around the Lymph Node and every occupied
 * Slot, fading outwards; `glow` (0–1, pulsing) scales them.
 */
function drawInflammationCue(graphics: Graphics, run: Run, glow: number): void {
  graphics.clear();
  if (glow <= 0) return;
  const halo = (x: number, y: number, radius: number) => {
    const reach = radius * (INFLAMMATION_GLOW_REACH - 1);
    for (let i = 0; i < INFLAMMATION_GLOW_RINGS; i++) {
      const progress = i / INFLAMMATION_GLOW_RINGS;
      const ringWidth = reach / INFLAMMATION_GLOW_RINGS;
      graphics
        .circle(x, y, radius + ringWidth * (i + 0.5))
        .stroke({ color: palette.inflammation, alpha: INFLAMMATION_GLOW_ALPHA * glow * (1 - progress) ** 2, width: ringWidth + 0.5 });
    }
  };
  halo(0, 0, run.lymphNode.radius);
  for (const slot of run.slots) if (slot.immuneCell) halo(slot.x, slot.y, INFLAMMATION_SLOT_RADIUS);
}

/**
 * Fever: a warm tone in screen space, strongest at the corners (like the
 * vignette); drawn once per size, its alpha follows the effect.
 */
function drawFeverEdge(graphics: Graphics, width: number, height: number): void {
  graphics.clear();
  const cx = width / 2;
  const cy = height / 2;
  const inner = Math.min(width, height) * FEVER_EDGE_INNER;
  const outer = Math.hypot(width, height) / 2;
  const step = (outer - inner) / VIGNETTE_RINGS;
  for (let i = 0; i < VIGNETTE_RINGS; i++) {
    const progress = (i + 1) / VIGNETTE_RINGS;
    graphics
      .circle(cx, cy, inner + step * (i + 0.5))
      .stroke({ color: palette.fever, alpha: FEVER_EDGE_ALPHA * progress * progress, width: step + 1 });
  }
}

/**
 * Tissue Repair: while any M2 Macrophage heals the Lymph Node, a faint green
 * rim pulses and a few soft "+" marks rise from its edge and fade.
 */
function drawTissueRepairCue(graphics: Graphics, radius: number, active: boolean, time: number): void {
  graphics.clear();
  if (!active) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
  graphics.circle(0, 0, radius * 1.08).stroke({ color: palette.tissueRepair, alpha: 0.12 + 0.12 * pulse, width: 2 });
  for (let i = 0; i < TISSUE_REPAIR_PARTICLE_COUNT; i++) {
    const phase = time / TISSUE_REPAIR_PARTICLE_SECONDS + i / TISSUE_REPAIR_PARTICLE_COUNT;
    const cycle = Math.floor(phase);
    const progress = phase - cycle;
    // Each cycle a particle appears at another place along the rim.
    const angle = idUnit(cycle * TISSUE_REPAIR_PARTICLE_COUNT + i, 150) * Math.PI * 2;
    const distance = radius * (0.75 + 0.35 * progress);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - progress * 6;
    const alpha = 0.55 * Math.sin(progress * Math.PI);
    const arm = 2.4;
    graphics
      .moveTo(x - arm, y)
      .lineTo(x + arm, y)
      .moveTo(x, y - arm)
      .lineTo(x, y + arm)
      .stroke({ color: palette.tissueRepair, alpha, width: 1.2, cap: 'round' });
  }
}

function drawPathogenHpBar(graphics: Graphics, pathogenRadius: number, fraction: number): void {
  const width = pathogenRadius * 1.8;
  const height = 2;
  const x = -width / 2;
  const y = -pathogenRadius - 6;
  graphics
    .clear()
    .rect(x, y, width, height)
    .fill({ color: palette.hpTrack, alpha: 0.8 })
    .rect(x, y, width * Math.max(fraction, 0), height)
    .fill({ color: lerpColor(palette.hpCritical, palette.hpHealthy, fraction), alpha: 0.95 });
}

/** Drawn extent of the boss shape from its centre along its length (x) and across it (y). */
const schistosomaExtent = (() => {
  const { minX, minY, maxX, maxY } = shapeBounds(pathogenShape('schistosoma'));
  return { along: Math.max(-minX, maxX), across: Math.max(-minY, maxY) };
})();

/**
 * A boss (Schistosoma): its head turns toward the Lymph Node, its body
 * undulates slowly and, while it regenerates, its surface pulses faintly.
 * Over it a thin red HP bar with a paler stretch spreading from its end and
 * a pulsing "+" while it regenerates, or a small antibody Y while it is
 * Opsonized (the regeneration stopped): the state reads by shape, not colour.
 */
function updateBoss(display: PathogenDisplay, pathogen: Pathogen, boss: BossConfig, radius: number, time: number): void {
  const rotation = Math.atan2(-pathogen.y, -pathogen.x) + Math.sin(time * 0.5 + display.wobblePhase) * 0.08;
  display.animatedBody.rotation = rotation;
  const bar = bossHpBar(pathogen, boss, time + display.wobblePhase);
  const pulse = bar.mark === 'regenerating' ? 0.5 + 0.5 * Math.sin(time * SCHISTOSOMA_PULSE_SPEED) : 0;
  display.animatedBody.context.clear();
  drawShape(display.animatedBody.context, schistosomaShape(time * SCHISTOSOMA_UNDULATION_SPEED + display.wobblePhase, pulse));

  // Above the turned outline, so the bar never overlaps the body.
  const top = Math.abs(Math.sin(rotation)) * schistosomaExtent.along + Math.abs(Math.cos(rotation)) * schistosomaExtent.across;
  const width = radius * 2;
  const height = 2.4;
  const x = -width / 2;
  const y = -top - BOSS_HP_BAR_GAP;
  const graphics = display.hpBar;
  graphics.visible = true;
  graphics
    .clear()
    .rect(x - 0.6, y - 0.6, width + 1.2, height + 1.2)
    .fill({ color: palette.hpTrack, alpha: 0.85 })
    .rect(x, y, width * bar.fraction, height)
    .fill({ color: palette.bossHp, alpha: 0.95 });
  if (bar.regeneration) {
    const spread = (bar.regeneration.to - bar.regeneration.from) * width;
    graphics.rect(x + width * bar.regeneration.from, y, spread, height).fill({ color: palette.bossHpRegeneration, alpha: 0.85 });
  }
  const markX = x + width + 5;
  const markY = y + height / 2;
  if (bar.mark === 'regenerating') {
    const arm = 2 + 0.5 * Math.sin(time * SCHISTOSOMA_PULSE_SPEED);
    graphics
      .moveTo(markX - arm, markY)
      .lineTo(markX + arm, markY)
      .moveTo(markX, markY - arm)
      .lineTo(markX, markY + arm)
      .stroke({ color: palette.bossHpRegeneration, alpha: 0.95, width: 1.2, cap: 'round' });
  } else if (bar.mark === 'opsonized') {
    // Arms up, stem down: an upright Y, as on the Opsonized rim.
    drawY(graphics.context, markX, markY + 0.6, 0, -1, 4.2, 1.1);
  }
}

function drawHpRing(graphics: Graphics, radius: number, fraction: number): void {
  const clamped = Math.min(Math.max(fraction, 0), 1);
  const start = -Math.PI / 2;
  graphics.clear().circle(0, 0, radius).stroke({ color: palette.hpTrack, alpha: 0.9, width: 3 });
  if (clamped > 0) {
    graphics
      .moveTo(Math.cos(start) * radius, Math.sin(start) * radius)
      .arc(0, 0, radius, start, start + clamped * Math.PI * 2)
      .stroke({ color: lerpColor(palette.hpCritical, palette.hpHealthy, clamped), alpha: 0.9, width: 3, cap: 'round' });
  }
}

/** Static slide texture in battlefield units: faint debris specks and the field-of-view edge. */
function drawSlide(battlefieldRadius: number): Graphics {
  const graphics = new Graphics();
  for (let i = 0; i < SLIDE_DEBRIS_COUNT; i++) {
    const angle = idUnit(i, 11) * Math.PI * 2;
    const distance = Math.sqrt(idUnit(i, 12)) * battlefieldRadius * 1.15;
    const size = 0.6 + idUnit(i, 13) * 2.2;
    graphics
      .circle(Math.cos(angle) * distance, Math.sin(angle) * distance, size)
      .fill({ color: palette.slideDebris, alpha: 0.05 + idUnit(i, 14) * 0.1 });
  }
  graphics.circle(0, 0, battlefieldRadius).stroke({ color: palette.fieldEdge, alpha: 0.35, width: 1 });
  return graphics;
}

/** Screen-space vignette: concentric rings darkening towards the corners. */
function drawBackground(graphics: Graphics, width: number, height: number): void {
  graphics.clear().rect(0, 0, width, height).fill({ color: palette.slideBackground });
  const cx = width / 2;
  const cy = height / 2;
  const inner = Math.min(width, height) * 0.38;
  const outer = Math.hypot(width, height) / 2;
  const step = (outer - inner) / VIGNETTE_RINGS;
  for (let i = 0; i < VIGNETTE_RINGS; i++) {
    const progress = (i + 1) / VIGNETTE_RINGS;
    graphics
      .circle(cx, cy, inner + step * (i + 0.5))
      .stroke({ color: palette.vignette, alpha: 0.7 * progress * progress, width: step + 1 });
  }
}
