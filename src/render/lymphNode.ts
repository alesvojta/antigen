import type { Graphics } from 'pixi.js';
import { palette } from './palette';

const LYMPH_NODE_OUTLINE_POINTS = 56;

/**
 * The Lymph Node's body around (0, 0): a translucent, slowly breathing
 * organic blob with a few nucleus-like inclusions. Shared by the battlefield
 * and the Immunopedia; adds to `graphics` without clearing it. `time` is in
 * real seconds, like the battlefield's visual time. Without its faint `glow`
 * only for measuring it.
 */
export function drawLymphNodeBody(graphics: Graphics, radius: number, time: number, { glow = true } = {}): void {
  const points: number[] = [];
  for (let i = 0; i < LYMPH_NODE_OUTLINE_POINTS; i++) {
    const angle = (i / LYMPH_NODE_OUTLINE_POINTS) * Math.PI * 2;
    const r =
      radius *
      (1 + 0.045 * Math.sin(3 * angle + time * 0.7) + 0.03 * Math.sin(5 * angle - time * 1.1) + 0.015 * Math.sin(8 * angle + time * 1.7));
    points.push(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  if (glow) graphics.circle(0, 0, radius * 1.35).fill({ color: palette.lymphNode, alpha: 0.06 });
  graphics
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
