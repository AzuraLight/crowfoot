/**
 * Pan and zoom of the diagram: screen = diagram × k + (x, y).
 * @module
 */

export interface View {
  k: number;
  x: number;
  y: number;
}

/** Diagram-space rectangle. */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Smallest rectangle holding every box and point; undefined when there are no boxes. */
export function boundsOf(
  boxes: { x: number; y: number; w: number; h: number }[],
  points: { x: number; y: number }[],
): Bounds | undefined {
  if (boxes.length === 0) return undefined;
  const xs = boxes.flatMap((b) => [b.x, b.x + b.w]).concat(points.map((p) => p.x));
  const ys = boxes.flatMap((b) => [b.y, b.y + b.h]).concat(points.map((p) => p.y));
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

const MIN_K = 0.2;
const MAX_K = 2.5;
/** Largest zoom a fit may choose, so a small diagram is not blown up. */
const FIT_MAX_K = 1.5;
/** Screen space kept free around a fitted diagram. */
const FIT_PAD = 50;

/**
 * View that shows all of `bounds` in a `width` × `height` screen, centred
 * horizontally and placed at the top.
 */
export function fitView(bounds: Bounds, width: number, height: number): View {
  const contentW = Math.max(1, bounds.maxX - bounds.minX);
  const contentH = Math.max(1, bounds.maxY - bounds.minY);
  const availW = Math.max(1, width - FIT_PAD * 2);
  const availH = Math.max(1, height - FIT_PAD * 2);
  const k = Math.max(MIN_K, Math.min(availW / contentW, availH / contentH, FIT_MAX_K));
  return {
    k,
    x: FIT_PAD - bounds.minX * k + (availW - contentW * k) / 2,
    y: FIT_PAD - bounds.minY * k,
  };
}

/**
 * Zooms by `factor` keeping the diagram point under the screen point (sx, sy) in place.
 * The zoom stays within [{@link MIN_K}, {@link MAX_K}].
 */
export function zoomAt(view: View, sx: number, sy: number, factor: number): View {
  const k = Math.max(MIN_K, Math.min(MAX_K, view.k * factor));
  const scale = k / view.k;
  return { k, x: sx - (sx - view.x) * scale, y: sy - (sy - view.y) * scale };
}
