// Where and how sharp a shared shape is baked into a texture, so a swarm of
// Pathogens draws as batched sprites instead of one draw call per Graphics.
// Pure numbers, no PixiJS here.

/** The region (in shape units) baked into a texture, and the anchor that keeps the shape origin at the sprite position. */
export interface ShapeTextureFrame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

/**
 * The bounds padded by `padding` (antialiased edges, stroke joins) and snapped
 * outward to whole units, so nothing of the shape is cut off.
 */
export function shapeTextureFrame(
  bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number },
  padding: number,
): ShapeTextureFrame {
  const x = Math.floor(bounds.minX - padding);
  const y = Math.floor(bounds.minY - padding);
  const width = Math.ceil(bounds.maxX + padding) - x;
  const height = Math.ceil(bounds.maxY + padding) - y;
  return { x, y, width, height, anchorX: -x / width, anchorY: -y / height };
}

/**
 * Texels per shape unit: two per device pixel the shape covers on screen
 * (`worldScale` CSS pixels per unit), never fewer than twice the device pixel
 * ratio, in whole steps so small resizes keep the baked textures.
 */
export function shapeTextureResolution(devicePixelRatio: number, worldScale: number): number {
  return Math.ceil(2 * devicePixelRatio * Math.max(1, worldScale));
}
