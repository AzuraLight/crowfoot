import type { Ref, Table } from '../../src/parser/model.ts';
import { cardinality } from '../diagram/cardinality.ts';
import type { Point } from '../diagram/route.ts';
import { el } from './svg.ts';

/** Crow's-foot length. */
const FOOT = 13;
/** Half-width of the foot at the table side. */
const SPREAD = 6;
/** Distance of the "one" bar from the table side. */
const BAR_GAP = 9;
const BAR_HALF = 7;

/**
 * Draws one end marker: a foot for "many", else a bar; plus a circle when optional.
 * @param out +1 when the line leaves the table to the right, -1 to the left.
 */
function drawEnd(parent: Element, at: Point, out: number, many: boolean, optional: boolean) {
  const { x, y } = at;
  if (many) {
    const apex = x + out * FOOT;
    for (const dy of [-SPREAD, 0, SPREAD]) el('line', { class: 'marker', x1: apex, y1: y, x2: x, y2: y + dy }, parent);
  } else {
    const bx = x + out * BAR_GAP;
    el('line', { class: 'marker', x1: bx, y1: y - BAR_HALF, x2: bx, y2: y + BAR_HALF }, parent);
  }
  if (optional) el('circle', { class: 'marker zero', cx: x + out * (FOOT + 6), cy: y, r: 4 }, parent);
}

/**
 * Draws a relation along `path` (child end first) with crow's-foot markers.
 * @param child the table holding the foreign key
 * @returns the relation's group.
 */
export function renderEdge(parent: Element, ref: Ref, child: Table, path: Point[]): SVGGElement {
  const g = el('g', { class: 'edge-group' }, parent);
  el('polyline', { class: 'edge', points: path.map((p) => `${p.x},${p.y}`).join(' ') }, g);
  const { many, optional } = cardinality(ref, child);
  const [a, a1] = [path[0], path[1]];
  const [b, b1] = [path[path.length - 1], path[path.length - 2]];
  drawEnd(g, a, Math.sign(a1.x - a.x), many, optional);
  drawEnd(g, b, Math.sign(b1.x - b.x), false, false);
  return g;
}
