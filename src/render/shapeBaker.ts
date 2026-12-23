import { Graphics, GraphicsContext, Rectangle, type Renderer, type Sprite, type Texture } from 'pixi.js';
import { shapeTextureFrame, shapeTextureResolution, type ShapeTextureFrame } from './shapeTexture';

/** Room around a baked shape for its antialiased edge and stroke joins (shape units). */
const BAKE_PADDING = 2;

/** A shared shape drawn once into a context and shown on sprites through its baked texture. */
export interface BakedShape {
  readonly context: GraphicsContext;
  readonly frame: ShapeTextureFrame;
  texture: Texture | null;
}

/**
 * Bakes shared shapes into textures, so many copies draw as batched sprites
 * instead of one draw call per many-vertex Graphics. Textures are baked on
 * first use and re-baked when the zoom needs another resolution; every sprite
 * shown through `show` gets the new texture.
 */
export interface ShapeBaker {
  /** A shape from a context the baker now owns, framed by `bounds` (default: the context's own bounds). */
  shape(context: GraphicsContext, bounds?: { minX: number; minY: number; maxX: number; maxY: number }): BakedShape;
  /** Shows `shape` on `sprite`, its origin at the sprite position. */
  show(sprite: Sprite, shape: BakedShape): void;
  /** Re-bakes if `worldScale` (CSS pixels per shape unit) needs another resolution. */
  setWorldScale(worldScale: number): void;
  /** Forgets a sprite about to be destroyed. */
  forget(sprite: Sprite): void;
  /** Destroys every texture and context (not the sprites). */
  destroy(): void;
}

export function createShapeBaker(renderer: Renderer, devicePixelRatio: number): ShapeBaker {
  const shapes: BakedShape[] = [];
  const shown = new Map<Sprite, BakedShape>();
  let resolution = shapeTextureResolution(devicePixelRatio, 1);

  const bake = (shape: BakedShape): Texture => {
    if (shape.texture) return shape.texture;
    const { frame } = shape;
    const graphics = new Graphics(shape.context);
    shape.texture = renderer.generateTexture({
      target: graphics,
      frame: new Rectangle(frame.x, frame.y, frame.width, frame.height),
      resolution,
      antialias: true,
    });
    graphics.destroy();
    return shape.texture;
  };

  const show = (sprite: Sprite, shape: BakedShape) => {
    sprite.texture = bake(shape);
    sprite.anchor.set(shape.frame.anchorX, shape.frame.anchorY);
    shown.set(sprite, shape);
  };

  return {
    shape(context, bounds) {
      const { minX, minY, maxX, maxY } = bounds ?? context.bounds;
      const shape: BakedShape = { context, frame: shapeTextureFrame({ minX, minY, maxX, maxY }, BAKE_PADDING), texture: null };
      shapes.push(shape);
      return shape;
    },
    show,
    setWorldScale(worldScale) {
      const next = shapeTextureResolution(devicePixelRatio, worldScale);
      if (next === resolution) return;
      resolution = next;
      for (const shape of shapes) {
        shape.texture?.destroy(true);
        shape.texture = null;
      }
      for (const [sprite, shape] of shown) show(sprite, shape);
    },
    forget(sprite) {
      shown.delete(sprite);
    },
    destroy() {
      for (const shape of shapes) {
        shape.texture?.destroy(true);
        shape.context.destroy();
      }
      shapes.length = 0;
      shown.clear();
    },
  };
}
