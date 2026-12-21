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

interface PathogenDisplay {
  readonly root: Container;
  readonly body: Graphics;
  readonly hpBar: Graphics;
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

  const cocciContexts = createCocciContexts();
  const projectileContext = createProjectileContext();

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
    const display = pathogenPool.pop() ?? createPathogenDisplay();
    display.id = pathogen.id;
    display.body.context = shapeFor(pathogen, cocciContexts);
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
        display = projectilePool.pop() ?? { graphics: new Graphics(projectileContext), seenFrame: 0 };
        projectileLayer.addChild(display.graphics);
        projectileDisplays.set(projectile.id, display);
      }
      display.seenFrame = frame;
      display.graphics.position.set(projectile.x, projectile.y);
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
      for (const context of cocciContexts.values()) context.destroy();
      projectileContext.destroy();
      immuneCellLayer.destroy();
      app.destroy(true, { children: true });
    },
  };
}

function createPathogenDisplay(): PathogenDisplay {
  const root = new Container();
  const body = new Graphics();
  const hpBar = new Graphics();
  root.addChild(body, hpBar);
  return {
    root,
    body,
    hpBar,
    id: 0,
    lastHp: 0,
    lastMaxHp: 0,
    seenFrame: 0,
    baseRotation: 0,
    wobblePhase: 0,
  };
}

/** Shape context for a Pathogen. M1 has only Streptococcus; other Pathogen Types get their own morphology later. */
function shapeFor(pathogen: Pathogen, cocci: Map<number, GraphicsContext>): GraphicsContext {
  const pathogenTypeId: PathogenTypeId = pathogen.pathogenTypeId;
  switch (pathogenTypeId) {
    case 'streptococcus':
      return cocci.get(cocciChainLength(pathogen.id))!;
  }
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

function createProjectileContext(): GraphicsContext {
  return new GraphicsContext()
    .circle(0, 0, 6)
    .fill({ color: palette.projectileGlow, alpha: 0.12 })
    .circle(0, 0, 3.5)
    .fill({ color: palette.projectileGlow, alpha: 0.3 })
    .circle(0, 0, 1.8)
    .fill({ color: palette.projectileNeutral, alpha: 1 });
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
