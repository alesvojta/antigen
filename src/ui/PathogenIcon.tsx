import type { PathogenTypeId } from '../data/config';
import { pathogenShape, shapeBounds, type ShapeFill } from '../render/pathogenShapes';

/** Smallest view box, in battlefield units (about the size of a 3-coccus chain's beads). */
const MIN_VIEW_WIDTH = 22;
const MIN_VIEW_HEIGHT = 17;

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const fillProps = (fill: ShapeFill | undefined) => (fill ? { fill: hex(fill.color), 'fill-opacity': fill.alpha } : { fill: 'none' });

/**
 * A Pathogen Type drawn as on the battlefield (same shape data and colours as
 * the renderer), as an SVG scaled to fit its box. Decorative: the name is
 * always next to it.
 */
export function PathogenIcon({ pathogenTypeId }: { pathogenTypeId: PathogenTypeId }) {
  const shape = pathogenShape(pathogenTypeId);
  const { minX, minY, maxX, maxY } = shapeBounds(shape);
  // The view box hugs the shape, but no smaller than a minimum, so small Pathogen
  // Types (Influenza, Candida Spore) stay smaller than big ones, as on the battlefield.
  const width = Math.max(maxX - minX, MIN_VIEW_WIDTH);
  const height = Math.max(maxY - minY, MIN_VIEW_HEIGHT);
  const viewBox = [(minX + maxX - width) / 2, (minY + maxY - height) / 2, width, height].join(' ');
  return (
    <svg class="pathogen-icon" viewBox={viewBox} aria-hidden="true">
      {shape.map((primitive, i) => {
        const stroke = primitive.stroke
          ? { stroke: hex(primitive.stroke.color), 'stroke-opacity': primitive.stroke.alpha, 'stroke-width': primitive.stroke.width }
          : {};
        switch (primitive.kind) {
          case 'circle':
            return <circle key={i} cx={primitive.x} cy={primitive.y} r={primitive.radius} {...fillProps(primitive.fill)} {...stroke} />;
          case 'ellipse':
            return (
              <ellipse
                key={i}
                cx={primitive.x}
                cy={primitive.y}
                rx={primitive.radiusX}
                ry={primitive.radiusY}
                {...fillProps(primitive.fill)}
                {...stroke}
              />
            );
          case 'line':
            return <line key={i} x1={primitive.x1} y1={primitive.y1} x2={primitive.x2} y2={primitive.y2} {...stroke} />;
          case 'polygon':
            return <polygon key={i} points={primitive.points.join(' ')} {...fillProps(primitive.fill)} {...stroke} stroke-linejoin="round" />;
        }
      })}
    </svg>
  );
}
