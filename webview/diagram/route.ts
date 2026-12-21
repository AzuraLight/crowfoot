/**
 * Orthogonal relation routing around tables.
 * @module
 */

import type { Box } from './layout.ts';

export interface Point {
  x: number;
  y: number;
}

/** A relation from a row of one table to a row of another (or the same) table. */
export interface Link {
  from: Box;
  fromY: number;
  to: Box;
  toY: number;
}

/**
 * Clearance around each table. Below half of {@link ROW_GAP} in the layout,
 * so the channel between two stacked tables stays open.
 */
export const MARGIN = 10;
/** Straight run out of a table side, long enough for the crow's-foot marker. */
const STUB = 24;
/** Cost of one bend: libavoid's default `segmentPenalty`. */
const BEND_PENALTY = 10;

/** Steps for the directions right, down, left, up. */
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

interface End {
  /** Where the line meets the table side. */
  at: Point;
  /** {@link STUB} out from the side; the search starts and ends here. */
  stub: Point;
  /** 1 = right side, -1 = left side. */
  side: 1 | -1;
}

function end(box: Box, y: number, side: 1 | -1): End {
  const x = side === 1 ? box.x + box.w : box.x;
  return { at: { x, y }, stub: { x: x + side * STUB, y }, side };
}

/**
 * Tables side by side: each end faces the other table. Tables sharing a
 * column (or one table referencing itself): both ends leave the right side.
 */
function ends(link: Link): [End, End] {
  const { from, to } = link;
  const overlap = from.x < to.x + to.w && to.x < from.x + from.w;
  const fromSide = overlap || from.x + from.w / 2 < to.x + to.w / 2 ? 1 : -1;
  const toSide = overlap ? 1 : fromSide === 1 ? -1 : 1;
  return [end(from, link.fromY, fromSide), end(to, link.toY, toSide)];
}

/**
 * Routes every link with horizontal and vertical segments that keep {@link MARGIN}
 * clear of every table. Candidate lines run along the grown table edges and
 * through every link end; a shortest-path search over their crossings, charging
 * {@link BEND_PENALTY} per bend, picks each route. A link whose end is boxed in
 * by another table gets a plain orthogonal line instead.
 * @param boxes every table, as obstacles
 * @returns one path per link, from its `from` row to its `to` row, without collinear points.
 */
export function route(boxes: Box[], links: Link[]): Point[][] {
  const obstacles = boxes.map((b) => ({
    x1: b.x - MARGIN, y1: b.y - MARGIN, x2: b.x + b.w + MARGIN, y2: b.y + b.h + MARGIN,
  }));
  const inside = (x: number, y: number) =>
    obstacles.some((o) => x > o.x1 && x < o.x2 && y > o.y1 && y < o.y2);

  const linkEnds = links.map(ends);
  const unique = (v: number[]) => [...new Set(v)].sort((a, b) => a - b);
  const xs = unique([...obstacles.flatMap((o) => [o.x1, o.x2]), ...linkEnds.flatMap(([a, b]) => [a.stub.x, b.stub.x])]);
  const ys = unique([...obstacles.flatMap((o) => [o.y1, o.y2]), ...linkEnds.flatMap(([a, b]) => [a.stub.y, b.stub.y])]);
  const nx = xs.length;
  const node = (xi: number, yi: number) => yi * nx + xi;

  // open[node * 4 + dir]: the step from node in dir stays clear of every obstacle.
  const open = new Uint8Array(nx * ys.length * 4);
  for (let yi = 0; yi < ys.length; yi++) {
    for (let xi = 0; xi < nx; xi++) {
      if (inside(xs[xi], ys[yi])) continue;
      for (let d = 0; d < 4; d++) {
        const xj = xi + DX[d];
        const yj = yi + DY[d];
        if (xj < 0 || yj < 0 || xj >= nx || yj >= ys.length || inside(xs[xj], ys[yj])) continue;
        if (!inside((xs[xi] + xs[xj]) / 2, (ys[yi] + ys[yj]) / 2)) open[node(xi, yi) * 4 + d] = 1;
      }
    }
  }

  return linkEnds.map(([a, b]) => {
    const grid = search(xs, ys, open, a, b);
    const path = grid ? [a.at, ...grid, b.at] : [a.at, a.stub, { x: a.stub.x, y: b.stub.y }, b.stub, b.at];
    return simplify(path);
  });
}

/**
 * Cheapest path over the grid from `a.stub` to `b.stub`, leaving `a`'s side outward.
 * Search states are (grid node, direction of travel); node = yi * xs.length + xi.
 * @param open `open[node * 4 + dir]` is 1 when the step from node in dir stays clear of every table.
 * @returns grid points from `a.stub` to `b.stub`, or undefined when there is no way through.
 */
function search(xs: number[], ys: number[], open: Uint8Array, a: End, b: End): Point[] | undefined {
  const nx = xs.length;
  const start = ys.indexOf(a.stub.y) * nx + xs.indexOf(a.stub.x);
  const goal = ys.indexOf(b.stub.y) * nx + xs.indexOf(b.stub.x);
  const startDir = a.side === 1 ? 0 : 2;

  const cost = new Float64Array(nx * ys.length * 4).fill(Infinity);
  const prev = new Int32Array(nx * ys.length * 4).fill(-1);
  const heap = new MinHeap();
  cost[start * 4 + startDir] = 0;
  heap.push(0, start * 4 + startDir);

  let best = -1;
  while (heap.size > 0) {
    const [c, state] = heap.pop();
    if (c > cost[state]) continue;
    const n = state >> 2;
    const dir = state & 3;
    if (n === goal) {
      best = state;
      break;
    }
    const xi = n % nx;
    const yi = Math.floor(n / nx);
    for (let d = 0; d < 4; d++) {
      if (d === (dir + 2) % 4 || !open[n * 4 + d]) continue;
      const m = (yi + DY[d]) * nx + xi + DX[d];
      const step = Math.abs(xs[xi + DX[d]] - xs[xi]) + Math.abs(ys[yi + DY[d]] - ys[yi]);
      const next = c + step + (d === dir ? 0 : BEND_PENALTY);
      if (next < cost[m * 4 + d]) {
        cost[m * 4 + d] = next;
        prev[m * 4 + d] = state;
        heap.push(next, m * 4 + d);
      }
    }
  }
  if (best < 0) return undefined;

  const points: Point[] = [];
  for (let s = best; s >= 0; s = prev[s]) {
    const n = s >> 2;
    points.push({ x: xs[n % nx], y: ys[Math.floor(n / nx)] });
  }
  return points.reverse();
}

/** Drops repeated points and points on a straight line between their neighbours. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.x === p.x && last.y === p.y) continue;
    const before = out[out.length - 2];
    if (before && ((before.x === last.x && last.x === p.x) || (before.y === last.y && last.y === p.y))) out.pop();
    out.push(p);
  }
  return out;
}

/** Binary min-heap of (key, value) pairs; `pop` returns the pair with the smallest key. */
class MinHeap {
  private keys: number[] = [];
  private values: number[] = [];

  get size() {
    return this.keys.length;
  }

  push(key: number, value: number) {
    const { keys, values } = this;
    let i = keys.length;
    keys.push(key);
    values.push(value);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent] <= key) break;
      keys[i] = keys[parent];
      values[i] = values[parent];
      i = parent;
    }
    keys[i] = key;
    values[i] = value;
  }

  pop(): [number, number] {
    const { keys, values } = this;
    const top: [number, number] = [keys[0], values[0]];
    const key = keys.pop()!;
    const value = values.pop()!;
    if (keys.length > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= keys.length) break;
        if (child + 1 < keys.length && keys[child + 1] < keys[child]) child++;
        if (keys[child] >= key) break;
        keys[i] = keys[child];
        values[i] = values[child];
        i = child;
      }
      keys[i] = key;
      values[i] = value;
    }
    return top;
  }
}
