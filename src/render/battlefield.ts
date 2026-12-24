import { Container, Graphics, GraphicsContext, Sprite, Texture, WebGLRenderer } from 'pixi.js';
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
import { createShapeBaker, type BakedShape, type ShapeBaker } from './shapeBaker';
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
import { createSwarmFade } from './swarmFade';

/**
 * PixiJS battlefield renderer. Reads the current Run every frame (via the
 * controller's frame callback) and draws it; never mutates it (ADR 0001).
 * Entities are diffed by id into pooled display objects; shapes that repeat
 * share one GraphicsContext each (projectiles, bursts) or, for the swarm's
 * Pathogen bodies and status marks, one baked texture each (src/render/shapeBaker.ts).
 */
export interface BattlefieldRenderer {
  destroy(): void;
}

/** How long a lost WebGL context may take to come back before the renderer is replaced anyway. */
const CONTEXT_RESTORE_WAIT_MS = 1000;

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
/** The Degranulation droplets have a stronger outline: their pink is close to the tint of a damaged Pathogen. */
const DEGRANULATION_HALO = 2.8;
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
/** A boss fades around a focused Slot only by this share of the swarm's fade: it is the main threat. */
const BOSS_FADE_SHARE = 0.6;
const HP_TRACK_ALPHA = 0.8;
const HP_FILL_ALPHA = 0.95;

/**
 * A Pathogen on the battlefield. Its parts sit directly in the Pathogen layer,
 * in drawing order (body, then its HP bar), without a container of their own,
 * so a swarm costs one moving sprite per Pathogen.
 */
interface PathogenDisplay {
  /** The shared shape of its Pathogen Type, baked into a texture (see ShapeBaker); not shown for a boss. */
  readonly body: Sprite;
  /** The HP bar of a damaged Pathogen: a track and the remaining HP over it (white sprites, tinted). */
  readonly hpTrack: Sprite;
  readonly hpFill: Sprite;
  /** Where the HP bar sits relative to the Pathogen (set when HP changes). */
  hpBarX: number;
  hpBarY: number;
  /** A boss's body and HP bar, redrawn every frame (it undulates and pulses); made on the first boss. */
  bossParts: BossParts | null;
  /** Whether this display shows a boss (its `bossParts`) instead of `body` and the HP bar sprites. */
  boss: boolean;
  /** Where the Pathogen is now (projectiles aim here, a burst starts here). */
  readonly position: { x: number; y: number };
  /**
   * Whether any status mark is shown. The marks sit in the mark layer above
   * every Pathogen body (so a swarm's neighbours never cover them), following
   * the Pathogen; hidden when it has none.
   */
  marked: boolean;
  /** Knotted ring of net strand around the rim while the Pathogen is slowed (shared shape per rim). */
  readonly slowMark: MarkDisplay;
  /** Antibody Ys on the rim while the Pathogen is Opsonized (shared shape per rim). */
  readonly opsonizationMarks: MarkDisplay;
  /** Droplets just off the rim while the Pathogen suffers Degranulation (shared shape per rim). */
  readonly degranulationDroplets: MarkDisplay;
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
}

/**
 * One status mark: its dark halo and its colour over it, two baked sprites
 * moved, turned and faded together. Two layers, not one texture, so a fading
 * mark blends like the shapes drawn one over the other.
 */
interface MarkDisplay {
  readonly halo: Sprite;
  readonly color: Sprite;
}

interface BossParts {
  readonly body: Graphics;
  readonly hpBar: Graphics;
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
  /** The graphics were lost (the browser took the WebGL context); this renderer must be replaced. */
  onLost: () => void,
): Promise<BattlefieldRenderer> {
  // WebGL directly, not Pixi's Application: its detection remembers one refused WebGL
  // context for good and falls back to other renderers, so a retry could not succeed.
  const renderer = new WebGLRenderer();
  const stage = new Container();
  await renderer.init({
    width: container.clientWidth,
    height: container.clientHeight,
    background: palette.slideBackground,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  container.appendChild(renderer.canvas);
  // Follows the container, not the window: a game launched from the Home Screen may get its size late.
  const resizeObserver = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = container;
    if (clientWidth > 0 && clientHeight > 0) renderer.resize(clientWidth, clientHeight);
  });
  resizeObserver.observe(container);
  // The baked textures do not survive a lost context, so a restored one needs a new renderer too.
  let lostTimer: ReturnType<typeof setTimeout> | undefined;
  const onContextLost = () => {
    clearTimeout(lostTimer);
    lostTimer = setTimeout(onLost, CONTEXT_RESTORE_WAIT_MS);
  };
  renderer.canvas.addEventListener('webglcontextlost', onContextLost);
  renderer.canvas.addEventListener('webglcontextrestored', onLost);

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
  // The layers that grow with the swarm are render groups of their own: the Lymph Node,
  // the Immune Cells and the Ability cues are redrawn every frame, and each redraw makes
  // Pixi re-collect its render group's instructions, which then stays small.
  for (const layer of [pathogenLayer, burstLayer, markLayer, projectileLayer]) layer.isRenderGroup = true;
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
  stage.addChild(background, feverEdge, world);
  // Only the Slot hit areas take pointer events. The stage is 'static', and Pixi
  // hit-tests every descendant of an interactive parent, so a visual drawn over a
  // Slot (a NET, a Pathogen, a projectile) would otherwise win the hit test and
  // turn a tap on the Immune Cell under it into a tap on the empty battlefield.
  const decorations = [background, feverEdge, inflammationCue, slide, rangeRing, lymphNodeBody, tissueRepairCue, hpRing, netLayer, pathogenLayer, burstLayer, markLayer, projectileLayer];
  for (const decoration of decorations) decoration.eventMode = 'none';
  // A tap on the battlefield outside any Slot clears the selection and closes the Slot menu (Slot taps bubble here too).
  stage.eventMode = 'static';
  stage.hitArea = renderer.screen;
  stage.on('pointertap', (event) => {
    if (event.target === stage) controller.tapBattlefield();
  });

  // Pathogen bodies and status marks are shared shapes baked into textures, so a
  // swarm draws as batched sprites, not one draw call per many-vertex Graphics.
  const baker = createShapeBaker(renderer, window.devicePixelRatio);
  const pathogenBodies = createPathogenBodies(baker);
  const projectileContexts = createProjectileContexts();
  const markShapes = createStatusMarkShapes(baker);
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
  const swarmFade = createSwarmFade();
  const focusedSlots = new Set<number>();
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
  // Cues drawn last frame: an inactive cue is cleared once, not every frame.
  let tissueRepairShown = false;
  let inflammationShown = false;
  let netsShown = false;

  const layout = (run: Run) => {
    const { width, height } = renderer.screen;
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    const transform = battlefieldTransform(width, height, run.config.battlefield.radius);
    world.position.set(transform.x, transform.y);
    world.scale.set(transform.scale);
    baker.setWorldScale(transform.scale);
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
    // The rim of the marks depends only on the Pathogen Type, so the shared shapes are set once.
    const rim = statusMarkRim(typeConfig.radius);
    showMarkShape(baker, display.slowMark, markShapes.slow(rim));
    showMarkShape(baker, display.opsonizationMarks, markShapes.opsonization(rim));
    showMarkShape(baker, display.degranulationDroplets, markShapes.degranulation(rim));
    hideMarks(display);
    display.boss = typeConfig.boss !== undefined;
    display.lastHp = pathogen.maxHp;
    display.lastMaxHp = pathogen.maxHp;
    display.baseRotation = idUnit(pathogen.id, 1) * Math.PI * 2;
    display.wobblePhase = idUnit(pathogen.id, 2) * Math.PI * 2;
    display.pathogenTypeId = pathogen.pathogenTypeId;
    display.radius = typeConfig.radius;
    if (display.boss) {
      const parts = (display.bossParts ??= { body: new Graphics(), hpBar: new Graphics() });
      parts.body.context.clear();
      parts.body.tint = 0xffffff;
      parts.hpBar.clear();
      pathogenLayer.addChild(parts.body, parts.hpBar);
    } else {
      baker.show(display.body, shapeFor(pathogen, pathogenBodies));
      display.body.tint = 0xffffff;
      display.hpTrack.visible = false;
      display.hpFill.visible = false;
      pathogenLayer.addChild(display.body, display.hpTrack, display.hpFill);
    }
    markLayer.addChild(...markSprites(display));
    return display;
  };

  const releasePathogenDisplay = (display: PathogenDisplay) => {
    if (display.boss) {
      pathogenLayer.removeChild(display.bossParts!.body, display.bossParts!.hpBar);
    } else {
      pathogenLayer.removeChild(display.body, display.hpTrack, display.hpFill);
    }
    markLayer.removeChild(...markSprites(display));
    pathogenPool.push(display);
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
    burst.root.position.set(display.position.x, display.position.y);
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
      burst.root.alpha = swarmFade.alphaAt(burst.root.x, burst.root.y, burst.pathogen.radius);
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
      display.position.x = pathogen.x;
      display.position.y = pathogen.y;
      const fade = swarmFade.alphaAt(pathogen.x, pathogen.y, display.radius);
      updateStatusMarks(display, pathogen, visualTime, fade);
      const boss = typeConfigs[pathogen.pathogenTypeId].boss;
      const hpChanged = pathogen.hp !== display.lastHp || pathogen.maxHp !== display.lastMaxHp;
      if (hpChanged) {
        display.lastHp = pathogen.hp;
        display.lastMaxHp = pathogen.maxHp;
      }
      const missing = 1 - Math.max(pathogen.hp, 0) / pathogen.maxHp;
      const tint = missing > 0 ? lerpColor(0xffffff, palette.pathogenDamaged, missing) : 0xffffff;
      if (boss) {
        // A boss has its own HP bar, drawn every frame.
        if (hpChanged) display.bossParts!.body.tint = tint;
        display.bossParts!.body.alpha = 1 - (1 - fade) * BOSS_FADE_SHARE;
        updateBoss(display.bossParts!, display, pathogen, boss, typeConfigs[pathogen.pathogenTypeId].radius, visualTime);
        continue;
      }
      const wobble = pathogen.inContact ? 0.6 : 0.25;
      display.body.position.set(pathogen.x, pathogen.y);
      display.body.alpha = fade;
      display.body.rotation = display.baseRotation + Math.sin(visualTime * 0.8 + display.wobblePhase) * wobble;
      if (hpChanged) {
        display.body.tint = tint;
        showPathogenHpBar(display, typeConfigs[pathogen.pathogenTypeId].radius, 1 - missing);
      }
      if (display.hpTrack.visible) {
        display.hpTrack.position.set(pathogen.x + display.hpBarX, pathogen.y + display.hpBarY);
        display.hpFill.position.set(pathogen.x + display.hpBarX, pathogen.y + display.hpBarY);
        display.hpTrack.alpha = HP_TRACK_ALPHA * fade;
        display.hpFill.alpha = HP_FILL_ALPHA * fade;
      }
    }
    for (const [id, display] of pathogenDisplays) {
      if (display.seenFrame === frame) continue;
      if (destroyedAtSeconds !== null) startBurst(display, destroyedAtSeconds);
      pathogenDisplays.delete(id);
      releasePathogenDisplay(display);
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
      const target = pathogenDisplays.get(projectile.targetId)?.position;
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
    swarmFade.reset();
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
    const tissueRepairActive = tissueRepair(run) > 0 && run.runEnd === null;
    if (tissueRepairActive || tissueRepairShown) drawTissueRepairCue(tissueRepairCue, run.lymphNode.radius, tissueRepairActive, visualTime);
    tissueRepairShown = tissueRepairActive;
    feverEdge.alpha = effectIntensity(run, 'fever');
    feverEdge.visible = feverEdge.alpha > 0;
    const glow = inflammationGlow(effectIntensity(run, 'inflammation'), visualTime);
    if (glow > 0 || inflammationShown) drawInflammationCue(inflammationCue, run, glow);
    inflammationShown = glow > 0;
    immuneCellLayer.update(run, visualTime, world.scale.x);
    if (run.nets.length > 0 || netsShown) drawNets(netLayer, run.nets);
    netsShown = run.nets.length > 0;
    // The swarm fades over the Slot under the pointer and the one whose menu is open (touch has no hover).
    focusedSlots.clear();
    if (run.runEnd === null) {
      for (const index of [controller.hoveredSlotIndex, controller.slotMenuSlotIndex]) {
        if (index !== null && run.slots[index]?.unlocked) focusedSlots.add(index);
      }
    }
    swarmFade.update(run.slots, focusedSlots, realSeconds);
    updatePathogens(run.pathogens, run.config.pathogenTypes, run.elapsedSeconds);
    // Game time: bursts freeze while paused and speed up with the game, like the oxidative burst.
    updateBursts(run.elapsedSeconds);
    updateProjectiles(run.projectiles);
    renderer.render({ container: stage });
  });

  return {
    destroy() {
      unsubscribe();
      clearTimeout(lostTimer);
      resizeObserver.disconnect();
      renderer.canvas.removeEventListener('webglcontextlost', onContextLost);
      renderer.canvas.removeEventListener('webglcontextrestored', onLost);
      // Pooled and live displays share contexts: destroy them without their
      // contexts first, then the shared contexts, then the renderer.
      for (const display of [...pathogenDisplays.values(), ...pathogenPool]) {
        // Shared textures and contexts belong to the baker, destroyed below.
        display.body.destroy();
        display.hpTrack.destroy();
        display.hpFill.destroy();
        display.bossParts?.body.destroy({ context: true });
        display.bossParts?.hpBar.destroy({ context: true });
        for (const sprite of markSprites(display)) sprite.destroy();
      }
      const projectileGraphics = [...projectileDisplays.values(), ...projectilePool].map((d) => d.graphics);
      for (const graphics of projectileGraphics) graphics.destroy();
      for (const burst of [...activeBursts, ...burstPool]) burst.root.destroy({ children: true });
      burstDropletContext.destroy();
      burstRingContext.destroy();
      baker.destroy();
      immuneCellLayer.destroy();
      stage.destroy({ children: true });
      renderer.destroy({ removeView: true });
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
  return {
    body: new Sprite(),
    hpTrack: new Sprite(Texture.WHITE),
    hpFill: new Sprite(Texture.WHITE),
    hpBarX: 0,
    hpBarY: 0,
    bossParts: null,
    boss: false,
    position: { x: 0, y: 0 },
    marked: false,
    slowMark: createMarkDisplay(),
    opsonizationMarks: createMarkDisplay(),
    degranulationDroplets: createMarkDisplay(),
    id: 0,
    lastHp: 0,
    lastMaxHp: 0,
    seenFrame: 0,
    baseRotation: 0,
    wobblePhase: 0,
    pathogenTypeId: 'streptococcus',
    radius: 0,
  };
}

function createMarkDisplay(): MarkDisplay {
  const halo = new Sprite();
  const color = new Sprite();
  halo.visible = false;
  color.visible = false;
  return { halo, color };
}

/** A Pathogen's mark sprites in drawing order: Ys on top, reaching over the Slow ring and between the droplets. */
function markSprites(display: PathogenDisplay): Sprite[] {
  const { slowMark, degranulationDroplets, opsonizationMarks } = display;
  return [slowMark.halo, slowMark.color, degranulationDroplets.halo, degranulationDroplets.color, opsonizationMarks.halo, opsonizationMarks.color];
}

/** Shared shapes, one per Pathogen Type (Streptococcus: one per chain length). */
interface PathogenBodies {
  readonly cocci: Map<number, BakedShape>;
  readonly influenza: BakedShape;
  readonly candida: BakedShape;
  readonly candidaSpore: BakedShape;
  /** Unused while Schistosoma is a boss (bosses are redrawn every frame), kept so every Pathogen Type has a shape. */
  readonly schistosoma: BakedShape;
}

function createPathogenBodies(baker: ShapeBaker): PathogenBodies {
  const body = (shape: PathogenShape) => baker.shape(shapeContext(shape), shapeBounds(shape));
  return {
    cocci: new Map(cocciChainLengths.map((length) => [length, body(pathogenShape('streptococcus', length))])),
    influenza: body(pathogenShape('influenza')),
    candida: body(pathogenShape('candida')),
    candidaSpore: body(pathogenShape('candidaSpore')),
    schistosoma: body(pathogenShape('schistosoma')),
  };
}

/** The shared shape of a Pathogen: each Pathogen Type has its own silhouette, not just its own colour. */
function shapeFor(pathogen: Pathogen, bodies: PathogenBodies): BakedShape {
  const pathogenTypeId: PathogenTypeId = pathogen.pathogenTypeId;
  switch (pathogenTypeId) {
    case 'streptococcus':
      return bodies.cocci.get(cocciChainLength(pathogen.id))!;
    case 'influenza':
      return bodies.influenza;
    case 'candida':
      return bodies.candida;
    case 'candidaSpore':
      return bodies.candidaSpore;
    case 'schistosoma':
      return bodies.schistosoma;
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
function updateStatusMarks(display: PathogenDisplay, pathogen: Pathogen, time: number, fade: number): void {
  // Most of a swarm has no status: skip building the marks.
  if (!pathogen.slow && !pathogen.opsonization && !pathogen.degranulation) {
    if (display.marked) hideMarks(display);
    return;
  }
  const marks = statusMarks(pathogen);
  display.marked = true;
  const { x, y } = pathogen;
  showMark(display.slowMark, marks.slow, x, y, display.baseRotation + time * 0.4, 1, fade);
  showMark(display.opsonizationMarks, marks.opsonization, x, y, display.baseRotation - time * 0.3, 1, fade);
  const pulse = 1 + 0.06 * Math.sin(time * 4 + display.wobblePhase);
  showMark(display.degranulationDroplets, marks.degranulation, x, y, display.baseRotation + time * 0.5, pulse, fade);
}

function hideMarks(display: PathogenDisplay): void {
  display.marked = false;
  for (const mark of [display.slowMark, display.opsonizationMarks, display.degranulationDroplets]) {
    mark.halo.visible = false;
    mark.color.visible = false;
  }
}

function showMark(display: MarkDisplay, mark: { readonly alpha: number } | null, x: number, y: number, rotation: number, scale: number, fade: number): void {
  placeMarkSprite(display.halo, mark, x, y, rotation, scale, fade);
  placeMarkSprite(display.color, mark, x, y, rotation, scale, fade);
}

function placeMarkSprite(sprite: Sprite, mark: { readonly alpha: number } | null, x: number, y: number, rotation: number, scale: number, fade: number): void {
  sprite.visible = mark !== null;
  if (!mark) return;
  sprite.position.set(x, y);
  sprite.rotation = rotation;
  sprite.scale.set(scale);
  sprite.alpha = mark.alpha * fade;
}

function showMarkShape(baker: ShapeBaker, display: MarkDisplay, shape: MarkShape): void {
  baker.show(display.halo, shape.halo);
  baker.show(display.color, shape.color);
}

/** A status mark's two layers: the dark halo and the colour drawn over it. */
type MarkLayer = 'halo' | 'color';

interface MarkShape {
  readonly halo: BakedShape;
  readonly color: BakedShape;
}

/**
 * Shared status mark shapes, one per rim radius (a few Pathogen Types), drawn
 * at their real size so every mark has the same bold stroke whatever its Pathogen.
 */
interface StatusMarkShapes {
  slow(rimRadius: number): MarkShape;
  opsonization(rimRadius: number): MarkShape;
  degranulation(rimRadius: number): MarkShape;
}

function createStatusMarkShapes(baker: ShapeBaker): StatusMarkShapes {
  const cached = (draw: (context: GraphicsContext, rimRadius: number, layer: MarkLayer) => void) => {
    const cache = new Map<number, MarkShape>();
    const layer = (rimRadius: number, markLayer: MarkLayer) => {
      const context = new GraphicsContext();
      draw(context, rimRadius, markLayer);
      return baker.shape(context);
    };
    return (rimRadius: number) => {
      let shape = cache.get(rimRadius);
      if (!shape) cache.set(rimRadius, (shape = { halo: layer(rimRadius, 'halo'), color: layer(rimRadius, 'color') }));
      return shape;
    };
  };
  return {
    slow: cached(drawSlowMark),
    opsonization: cached(drawOpsonizationMark),
    degranulation: cached(drawDegranulationMark),
  };
}

/** A slowed Pathogen: a ring of net strand just outside its rim, with knots along it. */
function drawSlowMark(context: GraphicsContext, rimRadius: number, layer: MarkLayer): void {
  const r = rimRadius + 0.8;
  const width = 1.1;
  const knot = 1.4;
  const knots = Array.from({ length: SLOW_KNOT_COUNT }, (_, i) => (i / SLOW_KNOT_COUNT) * Math.PI * 2);
  if (layer === 'halo') {
    context.circle(0, 0, r).stroke({ color: palette.statusMarkHalo, alpha: 0.7, width: width + STATUS_MARK_HALO });
    for (const angle of knots) context.circle(Math.cos(angle) * r, Math.sin(angle) * r, knot + STATUS_MARK_HALO / 2).fill({ color: palette.statusMarkHalo, alpha: 0.7 });
  } else {
    context.circle(0, 0, r).stroke({ color: palette.slowNet, alpha: 0.9, width });
    for (const angle of knots) context.circle(Math.cos(angle) * r, Math.sin(angle) * r, knot).fill({ color: palette.slowNet, alpha: 1 });
  }
}

/**
 * An Opsonized Pathogen carries antibody Ys on its rim, arms gripping the
 * surface and stems pointing outward.
 */
function drawOpsonizationMark(context: GraphicsContext, rimRadius: number, layer: MarkLayer): void {
  const length = 4.2;
  const width = 1.4;
  const fork = rimRadius + 3.2;
  const [color, alpha, strokeWidth] =
    layer === 'halo' ? [palette.statusMarkHalo, 0.75, width + STATUS_MARK_HALO] : [palette.antibody, 1, width];
  for (let i = 0; i < OPSONIZATION_MARK_COUNT; i++) {
    const angle = (i / OPSONIZATION_MARK_COUNT) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    drawY(context, ux * fork, uy * fork, -ux, -uy, length, strokeWidth, color, alpha);
  }
}

/**
 * A Pathogen suffering Degranulation sheds droplets (a dot with a smaller one
 * trailing outward) just off its rim, between where the Opsonization Ys sit.
 */
function drawDegranulationMark(context: GraphicsContext, rimRadius: number, layer: MarkLayer): void {
  const r = rimRadius + 2.4;
  for (let i = 0; i < DEGRANULATION_DROPLET_COUNT; i++) {
    const angle = ((i + 0.5) / DEGRANULATION_DROPLET_COUNT) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    if (layer === 'halo') {
      context
        .circle(ux * r, uy * r, 2 + DEGRANULATION_HALO / 2)
        .fill({ color: palette.statusMarkHalo, alpha: 0.95 })
        .circle(ux * (r + 2.9), uy * (r + 2.9), 1 + DEGRANULATION_HALO / 2)
        .fill({ color: palette.statusMarkHalo, alpha: 0.95 });
    } else {
      context
        .circle(ux * r, uy * r, 2)
        .fill({ color: palette.degranulation, alpha: 1 })
        .circle(ux * (r + 2.9), uy * (r + 2.9), 1)
        .fill({ color: palette.degranulation, alpha: 0.85 });
    }
  }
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

/**
 * The HP bar over a damaged Pathogen (hidden at full HP): a dark track and the
 * remaining HP over it, coloured from critical to healthy. White sprites,
 * tinted and stretched, so a hit never re-tessellates anything.
 */
function showPathogenHpBar(display: PathogenDisplay, pathogenRadius: number, fraction: number): void {
  const damaged = fraction < 1;
  display.hpTrack.visible = damaged;
  display.hpFill.visible = damaged;
  if (!damaged) return;
  const width = pathogenRadius * 1.8;
  const height = 2;
  display.hpBarX = -width / 2;
  display.hpBarY = -pathogenRadius - 6;
  display.hpTrack.setSize(width, height);
  display.hpTrack.tint = palette.hpTrack;
  display.hpFill.setSize(width * Math.max(fraction, 0), height);
  display.hpFill.tint = lerpColor(palette.hpCritical, palette.hpHealthy, fraction);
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
function updateBoss(
  parts: BossParts,
  display: PathogenDisplay,
  pathogen: Pathogen,
  boss: BossConfig,
  radius: number,
  time: number,
): void {
  const rotation = Math.atan2(-pathogen.y, -pathogen.x) + Math.sin(time * 0.5 + display.wobblePhase) * 0.08;
  parts.body.position.set(pathogen.x, pathogen.y);
  parts.hpBar.position.set(pathogen.x, pathogen.y);
  parts.body.rotation = rotation;
  const bar = bossHpBar(pathogen, boss, time + display.wobblePhase);
  const pulse = bar.mark === 'regenerating' ? 0.5 + 0.5 * Math.sin(time * SCHISTOSOMA_PULSE_SPEED) : 0;
  parts.body.context.clear();
  drawShape(parts.body.context, schistosomaShape(time * SCHISTOSOMA_UNDULATION_SPEED + display.wobblePhase, pulse));

  // Above the turned outline, so the bar never overlaps the body.
  const top = Math.abs(Math.sin(rotation)) * schistosomaExtent.along + Math.abs(Math.cos(rotation)) * schistosomaExtent.across;
  const width = radius * 2;
  const height = 2.4;
  const x = -width / 2;
  const y = -top - BOSS_HP_BAR_GAP;
  const graphics = parts.hpBar;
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
