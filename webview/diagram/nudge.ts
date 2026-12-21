/**
 * Spreads routes that run on top of each other.
 * @module
 */

import type { Point } from './route.ts';

/** Distance between spread segments: libavoid's default `idealNudgingDistance`. */
const GAP = 4;

interface Segment {
  path: number;
  /** The segment runs from point `index` to `index + 1`. */
  index: number;
  /** Extent along the line. */
  lo: number;
  hi: number;
}

/**
 * Moves inner segments of different routes that share a line and overlap apart
 * by {@link GAP}, centred on the original line. The first and last segment of a
 * route are attached to a table row and never move.
 * @returns new paths; the input is not changed.
 */
export function nudge(paths: Point[][]): Point[][] {
  const out = paths.map((p) => p.map((q) => ({ ...q })));
  // 'x': vertical segments (same x) shift sideways; 'y': horizontal ones shift up/down.
  for (const [axis, along] of [['x', 'y'], ['y', 'x']] as const) {
    const lines = new Map<number, Segment[]>();
    out.forEach((p, path) => {
      for (let index = 1; index + 2 < p.length; index++) {
        const [a, b] = [p[index], p[index + 1]];
        if (a[axis] !== b[axis]) continue;
        const segment = { path, index, lo: Math.min(a[along], b[along]), hi: Math.max(a[along], b[along]) };
        lines.set(a[axis], [...(lines.get(a[axis]) ?? []), segment]);
      }
    });
    for (const segments of lines.values()) {
      for (const group of overlapping(segments)) {
        group.sort((s, t) => s.path - t.path);
        group.forEach((s, k) => {
          const shift = (k - (group.length - 1) / 2) * GAP;
          out[s.path][s.index][axis] += shift;
          out[s.path][s.index + 1][axis] += shift;
        });
      }
    }
  }
  return out;
}

/** Groups of two or more segments on one line whose extents overlap. */
function overlapping(segments: Segment[]): Segment[][] {
  const sorted = [...segments].sort((s, t) => s.lo - t.lo);
  const groups: Segment[][] = [];
  let group: Segment[] = [];
  let reach = -Infinity;
  for (const s of sorted) {
    if (s.lo >= reach) {
      if (group.length > 1) groups.push(group);
      group = [];
    }
    group.push(s);
    reach = Math.max(reach, s.hi);
  }
  if (group.length > 1) groups.push(group);
  return groups;
}
