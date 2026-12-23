import { Application, Container, Graphics } from 'pixi.js';
import { useEffect, useRef } from 'preact/hooks';
import { config } from '../data/config';
import { apoptosisLoop } from '../render/apoptosis';
import { createApoptosisDisplay, drawImmuneCellApoptosis, drawImmuneCellPortrait } from '../render/immuneCells';
import { drawLymphNodeBody } from '../render/lymphNode';
import type { ImmuneCellKindId } from '../sim';

/** What a battlefield illustration shows: one Immune Cell kind, one dying by Apoptosis over and over, or the Lymph Node, drawn by the battlefield's own code. */
export type IllustrationSubject =
  | { readonly kind: 'immuneCell'; readonly immuneCellKindId: ImmuneCellKindId }
  | { readonly kind: 'apoptosis'; readonly immuneCellKindId: ImmuneCellKindId }
  | { readonly kind: 'lymphNode' };

/** Seed of the illustrated Immune Cell (its id on the battlefield): picks its lysosomes, nucleus angle and dendrites. */
const PORTRAIT_SEED = 3;
/** How much of the illustration's half-width the subject's farthest reach may fill. */
const FILL = 0.92;
/** Times (real seconds) sampled to find how far a subject ever reaches while it moves. */
const EXTENT_SAMPLE_SECONDS = 24;
const EXTENT_SAMPLE_STEP = 0.2;

/** A subject's display object and how to redraw it at a time (real seconds). */
interface SubjectDrawing {
  readonly view: Container;
  draw(time: number, glow?: boolean): void;
}

function createSubjectDrawing(subject: IllustrationSubject): SubjectDrawing {
  if (subject.kind === 'apoptosis') {
    const display = createApoptosisDisplay();
    return {
      view: display.container,
      draw(time, glow = true) {
        const { age, alpha } = apoptosisLoop(time);
        drawImmuneCellApoptosis(display, { kind: subject.immuneCellKindId, x: 0, y: 0, seed: PORTRAIT_SEED, level: 1, glow }, age, time);
        display.container.alpha = alpha;
      },
    };
  }
  const graphics = new Graphics();
  return {
    view: graphics,
    draw(time, glow = true) {
      graphics.clear();
      if (subject.kind === 'lymphNode') drawLymphNodeBody(graphics, config.lymphNode.radius, time, { glow });
      else drawImmuneCellPortrait(graphics, { kind: subject.immuneCellKindId, x: 0, y: 0, seed: PORTRAIT_SEED, level: 1, glow }, time);
    },
  };
}

const extents = new Map<string, number>();
const subjectKey = (subject: IllustrationSubject) => (subject.kind === 'lymphNode' ? 'lymphNode' : `${subject.kind}:${subject.immuneCellKindId}`);

/**
 * How far from its centre a subject ever draws (battlefield units), over a
 * stretch of its animation: the scale that fits it never clips a dendrite.
 * Its faint glow does not count: it may fade out past the round backdrop's edge.
 */
export function illustrationExtent(subject: IllustrationSubject): number {
  const key = subjectKey(subject);
  const known = extents.get(key);
  if (known !== undefined) return known;
  const { view, draw } = createSubjectDrawing(subject);
  let extent = 0;
  for (let time = 0; time <= EXTENT_SAMPLE_SECONDS; time += EXTENT_SAMPLE_STEP) {
    draw(time, false);
    const { minX, minY, maxX, maxY } = view.getLocalBounds();
    extent = Math.max(extent, -minX, -minY, maxX, maxY);
  }
  view.destroy({ children: true });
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
    const { view, draw } = createSubjectDrawing(subject);
    const stage = new Container();
    stage.addChild(view);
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
        stage.position.set(size / 2, size / 2);
        stage.scale.set(scale);
        app.stage.addChild(stage);
        element.appendChild(app.canvas);
        app.ticker.add((ticker) => {
          time += ticker.deltaMS / 1000;
          draw(time);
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
