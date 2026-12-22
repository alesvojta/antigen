import { Application, Graphics } from 'pixi.js';
import { useEffect, useRef } from 'preact/hooks';
import { config } from '../data/config';
import { drawImmuneCellPortrait } from '../render/immuneCells';
import { drawLymphNodeBody } from '../render/lymphNode';
import type { ImmuneCellKindId } from '../sim';

/** What a battlefield illustration shows: one Immune Cell kind or the Lymph Node, drawn by the battlefield's own code. */
export type IllustrationSubject =
  | { readonly kind: 'immuneCell'; readonly immuneCellKindId: ImmuneCellKindId }
  | { readonly kind: 'lymphNode' };

/** Seed of the illustrated Immune Cell (its id on the battlefield): picks its lysosomes, nucleus angle and dendrites. */
const PORTRAIT_SEED = 3;
/** How much of the illustration's half-width the subject's farthest reach may fill. */
const FILL = 0.92;
/** Times (real seconds) sampled to find how far a subject ever reaches while it moves. */
const EXTENT_SAMPLE_SECONDS = 24;
const EXTENT_SAMPLE_STEP = 0.2;

function drawSubject(graphics: Graphics, subject: IllustrationSubject, time: number, glow = true): void {
  if (subject.kind === 'lymphNode') {
    drawLymphNodeBody(graphics, config.lymphNode.radius, time, { glow });
    return;
  }
  drawImmuneCellPortrait(graphics, { kind: subject.immuneCellKindId, x: 0, y: 0, seed: PORTRAIT_SEED, level: 1, glow }, time);
}

const extents = new Map<string, number>();
const subjectKey = (subject: IllustrationSubject) => (subject.kind === 'lymphNode' ? 'lymphNode' : subject.immuneCellKindId);

/**
 * How far from its centre a subject ever draws (battlefield units), over a
 * stretch of its animation: the scale that fits it never clips a dendrite.
 * Its faint glow does not count: it may fade out past the round backdrop's edge.
 */
export function illustrationExtent(subject: IllustrationSubject): number {
  const key = subjectKey(subject);
  const known = extents.get(key);
  if (known !== undefined) return known;
  const graphics = new Graphics();
  let extent = 0;
  for (let time = 0; time <= EXTENT_SAMPLE_SECONDS; time += EXTENT_SAMPLE_STEP) {
    drawSubject(graphics.clear(), subject, time, false);
    const { minX, minY, maxX, maxY } = graphics.getLocalBounds();
    extent = Math.max(extent, -minX, -minY, maxX, maxY);
  }
  graphics.destroy();
  extents.set(key, extent);
  return extent;
}

/**
 * An Immune Cell or the Lymph Node as it looks on the battlefield, gently
 * animated in its own small Pixi canvas (transparent, so the round backdrop
 * shows through). `extent` lets a pair share one scale, so their sizes compare
 * as on the battlefield. The Pixi application is destroyed on unmount, also
 * when that happens during its asynchronous init, so switching Entries never
 * piles up WebGL contexts. Decorative: the name is next to it.
 */
export function BattlefieldIllustration({
  subject,
  size,
  extent,
}: {
  subject: IllustrationSubject;
  /** Width and height in CSS pixels. */
  size: number;
  extent?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const key = subjectKey(subject);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let unmounted = false;
    let ready = false;
    const app = new Application();
    const graphics = new Graphics();
    const scale = ((size / 2) * FILL) / (extent ?? illustrationExtent(subject));
    let time = 0;

    void app
      .init({
        width: size,
        height: size,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        sharedTicker: false,
      })
      .then(() => {
        ready = true;
        if (unmounted) {
          app.destroy(true, { children: true });
          return;
        }
        graphics.position.set(size / 2, size / 2);
        graphics.scale.set(scale);
        app.stage.addChild(graphics);
        element.appendChild(app.canvas);
        app.ticker.add((ticker) => {
          time += ticker.deltaMS / 1000;
          drawSubject(graphics.clear(), subject, time);
        });
      });

    return () => {
      unmounted = true;
      // A half-initialised application cannot be destroyed: the init callback does it.
      if (ready) app.destroy(true, { children: true });
    };
    // `subject` is identified by its key: a new object for the same subject must not restart the canvas.
  }, [key, size, extent]);

  return <div class="battlefield-illustration" ref={host} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
