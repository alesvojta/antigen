import { Application, Container, Graphics, GraphicsContext } from 'pixi.js';
import type { PathogenTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import type { LymphNode, Pathogen, Projectile, Run } from '../sim';
import { createImmuneCellLayer } from './immuneCells';
import { battlefieldTransform, cocciChainLength, idUnit, lerpColor, MAX_COCCI_CHAIN, MIN_COCCI_CHAIN } from './geometry';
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

const LYMPH_NODE_OUTLINE_POINTS = 56;
const SLIDE_DEBRIS_COUNT = 140;
const VIGNETTE_RINGS = 28;
/** Redraw the HP ring only when HP changes by more than this fraction. */
const HP_RING_EPSILON = 0.002;
/** The slow net shape is drawn at this radius and scaled to each Pathogen Type. */
const SLOW_NET_RADIUS = 10;
/** The slow net fades out over a slow's last this many seconds. */
const SLOW_NET_FADE_SECONDS = 0.3;
/** The Opsonization marks are drawn on a rim of this radius and scaled to each Pathogen Type. */
const OPSONIZATION_RIM_RADIUS = 10;
/** Antibodies stuck on the rim of an Opsonized Pathogen. */
const OPSONIZATION_MARK_COUNT = 5;
/** The Opsonization marks fade out over its last this many seconds. */
const OPSONIZATION_FADE_SECONDS = 0.5;
/** Tiny Pathogens (Influenza) get marks no smaller than for this radius, so the Ys stay legible. */
const MIN_MARKED_RADIUS = 7.5;

interface PathogenDisplay {
  readonly root: Container;
  readonly body: Graphics;
  readonly hpBar: Graphics;
  /** Fine net over the Pathogen while it is slowed (shares one context). */
  readonly slowNet: Graphics;
  /** Small antibody Ys on the rim while the Pathogen is Opsonized (shares one context). */
  readonly opsonizationMarks: Graphics;
  id: number;
  lastHp: number;
  lastMaxHp: number;
  /** Frame stamp of the last frame this display was matched to a Pathogen. */
  seenFrame: number;
  baseRotation: number;
  wobblePhase: number;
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
  const world = new Container();
  const slide = drawSlide(controller.run.config.battlefield.radius);
  const rangeRing = new Graphics();
  const lymphNodeBody = new Graphics();
  const hpRing = new Graphics();
  const immuneCellLayer = createImmuneCellLayer(controller);
  const pathogenLayer = new Container();
  const projectileLayer = new Container();
  world.addChild(slide, rangeRing, lymphNodeBody, hpRing, immuneCellLayer.container, pathogenLayer, projectileLayer);
  app.stage.addChild(background, world);
  // A tap on the battlefield outside any Slot clears the selection and closes the Slot menu (Slot taps bubble here too).
  app.stage.eventMode = 'static';
  app.stage.hitArea = app.screen;
  app.stage.on('pointertap', (event) => {
    if (event.target === app.stage) controller.tapBattlefield();
  });

  const pathogenContexts = createPathogenContexts();
  const projectileContexts = createProjectileContexts();
  const slowNetContext = createSlowNetContext();
  const opsonizationContext = createOpsonizationContext();

  const pathogenDisplays = new Map<number, PathogenDisplay>();
  const pathogenPool: PathogenDisplay[] = [];
  const projectileDisplays = new Map<number, ProjectileDisplay>();
  const projectilePool: ProjectileDisplay[] = [];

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
  };

  const updateLymphNode = (lymphNode: LymphNode) => {
    drawLymphNodeBody(lymphNodeBody, lymphNode.radius, visualTime);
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
    const display = pathogenPool.pop() ?? createPathogenDisplay(slowNetContext, opsonizationContext);
    display.id = pathogen.id;
    display.slowNet.visible = false;
    display.opsonizationMarks.visible = false;
    display.body.context = shapeFor(pathogen, pathogenContexts);
    display.body.tint = 0xffffff;
    display.hpBar.clear();
    display.hpBar.visible = false;
    display.lastHp = pathogen.maxHp;
    display.lastMaxHp = pathogen.maxHp;
    display.baseRotation = idUnit(pathogen.id, 1) * Math.PI * 2;
    display.wobblePhase = idUnit(pathogen.id, 2) * Math.PI * 2;
    display.root.visible = true;
    pathogenLayer.addChild(display.root);
    return display;
  };

  const updatePathogens = (pathogens: readonly Pathogen[], typeConfigs: Run['config']['pathogenTypes']) => {
    for (const pathogen of pathogens) {
      let display = pathogenDisplays.get(pathogen.id);
      if (!display) {
        display = acquirePathogenDisplay(pathogen);
        pathogenDisplays.set(pathogen.id, display);
      }
      display.seenFrame = frame;
      display.root.position.set(pathogen.x, pathogen.y);
      const wobble = pathogen.inContact ? 0.6 : 0.25;
      display.body.rotation = display.baseRotation + Math.sin(visualTime * 0.8 + display.wobblePhase) * wobble;
      updateSlowNet(display, pathogen, typeConfigs[pathogen.pathogenTypeId].radius, visualTime);
      updateOpsonizationMarks(display, pathogen, typeConfigs[pathogen.pathogenTypeId].radius, visualTime);

      if (pathogen.hp !== display.lastHp || pathogen.maxHp !== display.lastMaxHp) {
        display.lastHp = pathogen.hp;
        display.lastMaxHp = pathogen.maxHp;
        const missing = 1 - Math.max(pathogen.hp, 0) / pathogen.maxHp;
        const damaged = missing > 0;
        display.body.tint = damaged ? lerpColor(0xffffff, palette.pathogenDamaged, missing) : 0xffffff;
        display.hpBar.visible = damaged;
        if (damaged) drawPathogenHpBar(display.hpBar, typeConfigs[pathogen.pathogenTypeId].radius, 1 - missing);
      }
    }
    for (const [id, display] of pathogenDisplays) {
      if (display.seenFrame === frame) continue;
      pathogenDisplays.delete(id);
      pathogenLayer.removeChild(display.root);
      pathogenPool.push(display);
    }
  };

  const updateProjectiles = (projectiles: readonly Projectile[]) => {
    for (const projectile of projectiles) {
      let display = projectileDisplays.get(projectile.id);
      if (!display) {
        display = projectilePool.pop() ?? { graphics: new Graphics(), seenFrame: 0 };
        display.graphics.context = projectileShapeFor(projectile, projectileContexts);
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
    updatePathogens([], lastRun!.config.pathogenTypes);
    updateProjectiles([]);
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
    immuneCellLayer.update(run, visualTime);
    updatePathogens(run.pathogens, run.config.pathogenTypes);
    updateProjectiles(run.projectiles);
    app.render();
  });

  return {
    destroy() {
      unsubscribe();
      // Pooled and live displays share contexts: destroy them without their
      // contexts first, then the shared contexts, then the app.
      const pathogenRoots = [...pathogenDisplays.values(), ...pathogenPool].map((d) => d.root);
      for (const root of pathogenRoots) root.destroy({ children: true });
      const projectileGraphics = [...projectileDisplays.values(), ...projectilePool].map((d) => d.graphics);
      for (const graphics of projectileGraphics) graphics.destroy();
      for (const context of pathogenContexts.cocci.values()) context.destroy();
      pathogenContexts.influenza.destroy();
      pathogenContexts.candida.destroy();
      pathogenContexts.candidaSpore.destroy();
      projectileContexts.neutral.destroy();
      projectileContexts.antibody.destroy();
      slowNetContext.destroy();
      opsonizationContext.destroy();
      immuneCellLayer.destroy();
      app.destroy(true, { children: true });
    },
  };
}

function createPathogenDisplay(slowNetContext: GraphicsContext, opsonizationContext: GraphicsContext): PathogenDisplay {
  const root = new Container();
  const body = new Graphics();
  const hpBar = new Graphics();
  const slowNet = new Graphics(slowNetContext);
  slowNet.visible = false;
  const opsonizationMarks = new Graphics(opsonizationContext);
  opsonizationMarks.visible = false;
  root.addChild(body, slowNet, opsonizationMarks, hpBar);
  return {
    root,
    body,
    hpBar,
    slowNet,
    opsonizationMarks,
    id: 0,
    lastHp: 0,
    lastMaxHp: 0,
    seenFrame: 0,
    baseRotation: 0,
    wobblePhase: 0,
  };
}

/** Shared shape contexts, one per Pathogen Type (Streptococcus: one per chain length). */
interface PathogenContexts {
  readonly cocci: Map<number, GraphicsContext>;
  readonly influenza: GraphicsContext;
  readonly candida: GraphicsContext;
  readonly candidaSpore: GraphicsContext;
}

function createPathogenContexts(): PathogenContexts {
  return {
    cocci: createCocciContexts(),
    influenza: createInfluenzaContext(),
    candida: createCandidaContext(),
    candidaSpore: createCandidaSporeContext(),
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
  }
}

/** Influenza: a small sphere with a fringe of knobbed radial spikes, ~6 units radius overall. */
function createInfluenzaContext(): GraphicsContext {
  const coreRadius = 3.8;
  const spikeLength = 2.4;
  const spikes = 12;
  const context = new GraphicsContext().circle(0, 0, coreRadius + spikeLength + 1).fill({ color: palette.influenza, alpha: 0.1 });
  for (let i = 0; i < spikes; i++) {
    const angle = (i / spikes) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tip = coreRadius + spikeLength;
    context
      .moveTo(cos * coreRadius, sin * coreRadius)
      .lineTo(cos * tip, sin * tip)
      .stroke({ color: palette.influenzaSpike, alpha: 0.85, width: 0.8 })
      .circle(cos * tip, sin * tip, 0.7)
      .fill({ color: palette.influenzaSpike, alpha: 0.9 });
  }
  return context
    .circle(0, 0, coreRadius)
    .fill({ color: palette.influenza, alpha: 0.6 })
    .stroke({ color: palette.influenzaSpike, alpha: 0.9, width: 1 })
    .circle(-coreRadius * 0.3, -coreRadius * 0.3, coreRadius * 0.35)
    .fill({ color: 0xffffff, alpha: 0.25 });
}

/** Candida: a large oval yeast cell with a smaller bud on one end, ~16 units radius overall. */
function createCandidaContext(): GraphicsContext {
  const context = new GraphicsContext()
    .ellipse(1.5, 0, 17, 12)
    .fill({ color: palette.candida, alpha: 0.1 });
  // The bud first, so the mother cell's membrane overlaps the neck between them.
  context
    .ellipse(10.5, -2, 5.5, 4.2)
    .fill({ color: palette.candida, alpha: 0.5 })
    .stroke({ color: palette.candidaMembrane, alpha: 0.85, width: 1 });
  return context
    .ellipse(-2.5, 0.5, 11, 8.5)
    .fill({ color: palette.candida, alpha: 0.5 })
    .stroke({ color: palette.candidaMembrane, alpha: 0.9, width: 1.2 })
    .circle(-3.5, 1.5, 3)
    .fill({ color: palette.candidaNucleus, alpha: 0.45 })
    .ellipse(-6, -3.5, 3, 1.6)
    .fill({ color: 0xffffff, alpha: 0.22 });
}

/** Candida Spore: a small plain oval, ~5 units radius. */
function createCandidaSporeContext(): GraphicsContext {
  return new GraphicsContext()
    .ellipse(0, 0, 6.5, 5)
    .fill({ color: palette.candida, alpha: 0.12 })
    .ellipse(0, 0, 5, 3.4)
    .fill({ color: palette.candida, alpha: 0.6 })
    .stroke({ color: palette.candidaMembrane, alpha: 0.9, width: 1 })
    .circle(-1.4, -1, 1)
    .fill({ color: 0xffffff, alpha: 0.25 });
}

/** Streptococcus: a short chain of cocci (spheres) along the local x axis, ~10 units radius overall. */
function createCocciContexts(): Map<number, GraphicsContext> {
  const contexts = new Map<number, GraphicsContext>();
  const beadRadius = 4.6;
  const spacing = beadRadius * 1.75;
  for (let length = MIN_COCCI_CHAIN; length <= MAX_COCCI_CHAIN; length++) {
    const context = new GraphicsContext();
    const start = (-(length - 1) * spacing) / 2;
    // Faint halo (capsule) around the chain, then the beads, then highlights.
    for (let bead = 0; bead < length; bead++) {
      context.circle(start + bead * spacing, 0, beadRadius * 1.45).fill({ color: palette.streptococcus, alpha: 0.12 });
    }
    for (let bead = 0; bead < length; bead++) {
      context
        .circle(start + bead * spacing, 0, beadRadius)
        .fill({ color: palette.streptococcus, alpha: 0.55 })
        .stroke({ color: palette.streptococcusMembrane, alpha: 0.85, width: 1 });
    }
    for (let bead = 0; bead < length; bead++) {
      context
        .circle(start + bead * spacing - beadRadius * 0.3, -beadRadius * 0.3, beadRadius * 0.35)
        .fill({ color: 0xffffff, alpha: 0.25 });
    }
    contexts.set(length, context);
  }
  return contexts;
}

/**
 * A slowed Pathogen is wrapped in a fine net of strands (a shape, so it reads
 * without colour too), slowly turning and fading out as the slow runs out.
 */
function updateSlowNet(display: PathogenDisplay, pathogen: Pathogen, pathogenRadius: number, time: number): void {
  const slow = pathogen.slow;
  display.slowNet.visible = slow !== null;
  if (!slow) return;
  display.slowNet.scale.set((pathogenRadius * 1.3) / SLOW_NET_RADIUS);
  display.slowNet.rotation = display.baseRotation + time * 0.4;
  display.slowNet.alpha = Math.min(1, slow.secondsLeft / SLOW_NET_FADE_SECONDS);
}

/** Two crossing sets of strands inside a circle, with knots where they cross: a fine net. */
function createSlowNetContext(): GraphicsContext {
  const r = SLOW_NET_RADIUS;
  const context = new GraphicsContext();
  const offsets = [-0.55, 0, 0.55];
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const offset of offsets) {
      // A chord of the circle, `offset × r` from its centre, along (dx, dy).
      const half = r * Math.sqrt(1 - offset * offset);
      const ox = -dy * offset * r;
      const oy = dx * offset * r;
      context.moveTo(ox - dx * half, oy - dy * half).lineTo(ox + dx * half, oy + dy * half);
    }
  }
  context.stroke({ color: palette.slowNet, alpha: 0.6, width: 0.6, cap: 'round' });
  context.circle(0, 0, r).stroke({ color: palette.slowNet, alpha: 0.45, width: 0.6 });
  // Knots at the crossings inside the circle.
  // A +45° strand at offset a crosses a −45° strand at offset b here (the normals are orthogonal).
  for (const a of offsets) {
    for (const b of offsets) {
      const x = r * Math.SQRT1_2 * (b - a);
      const y = r * Math.SQRT1_2 * (a + b);
      if (Math.hypot(x, y) < r * 0.95) context.circle(x, y, 0.7).fill({ color: palette.slowNet, alpha: 0.75 });
    }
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
function drawY(context: GraphicsContext, x: number, y: number, ux: number, uy: number, length: number, width: number): void {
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
    .stroke({ color: palette.antibody, alpha: 0.95, width, cap: 'round', join: 'round' });
}

/**
 * An Opsonized Pathogen carries a few small antibody Ys on its rim, arms
 * gripping the surface and stems pointing outward: a shape outside the body,
 * so it reads without colour and alongside the slow net inside it. The marks
 * slowly turn and fade out as the Opsonization runs out.
 */
function updateOpsonizationMarks(display: PathogenDisplay, pathogen: Pathogen, pathogenRadius: number, time: number): void {
  const opsonization = pathogen.opsonization;
  display.opsonizationMarks.visible = opsonization !== null;
  if (!opsonization) return;
  display.opsonizationMarks.scale.set(Math.max(pathogenRadius, MIN_MARKED_RADIUS) / OPSONIZATION_RIM_RADIUS);
  display.opsonizationMarks.rotation = display.baseRotation - time * 0.3;
  display.opsonizationMarks.alpha = Math.min(1, opsonization.secondsLeft / OPSONIZATION_FADE_SECONDS);
}

function createOpsonizationContext(): GraphicsContext {
  const context = new GraphicsContext();
  for (let i = 0; i < OPSONIZATION_MARK_COUNT; i++) {
    const angle = (i / OPSONIZATION_MARK_COUNT) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    // Fork just outside the rim; arms point inward to the surface, stem outward.
    const fork = OPSONIZATION_RIM_RADIUS + 2.2;
    drawY(context, ux * fork, uy * fork, -ux, -uy, 3.6, 1);
  }
  return context;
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

/** Translucent, slowly breathing organic blob with a few nucleus-like inclusions. */
function drawLymphNodeBody(graphics: Graphics, radius: number, time: number): void {
  const points: number[] = [];
  for (let i = 0; i < LYMPH_NODE_OUTLINE_POINTS; i++) {
    const angle = (i / LYMPH_NODE_OUTLINE_POINTS) * Math.PI * 2;
    const r =
      radius *
      (1 + 0.045 * Math.sin(3 * angle + time * 0.7) + 0.03 * Math.sin(5 * angle - time * 1.1) + 0.015 * Math.sin(8 * angle + time * 1.7));
    points.push(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  graphics
    .clear()
    .circle(0, 0, radius * 1.35)
    .fill({ color: palette.lymphNode, alpha: 0.06 })
    .poly(points)
    .fill({ color: palette.lymphNode, alpha: 0.32 })
    .stroke({ color: palette.lymphNodeMembrane, alpha: 0.75, width: 2 });
  const inclusions: [number, number, number][] = [
    [-0.3, -0.2, 0.28],
    [0.28, 0.12, 0.22],
    [-0.05, 0.38, 0.17],
  ];
  for (const [ox, oy, size] of inclusions) {
    const drift = Math.sin(time * 0.5 + ox * 10) * radius * 0.04;
    graphics
      .circle(ox * radius + drift, oy * radius - drift, size * radius)
      .fill({ color: palette.lymphNodeNucleus, alpha: 0.35 });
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
