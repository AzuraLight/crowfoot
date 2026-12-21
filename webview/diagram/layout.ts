/**
 * Layered auto-layout.
 * @module
 */

import type { Schema } from '../../src/parser/model.ts';

export interface Size {
  w: number;
  h: number;
}

/** A table's place in diagram coordinates (top-left corner and size). */
export interface Box extends Size {
  x: number;
  y: number;
}

/** Horizontal gap between columns. */
const COL_GAP = 80;
/** Vertical gap between tables in one column. */
export const ROW_GAP = 44;
/** Reordering passes over all columns. */
const SWEEPS = 6;

/**
 * Places every table. A table's column is the length of the longest FK chain
 * from it to the tables it references, so referenced tables sit to the left.
 * Within a column, tables are ordered by the mean row of their neighbours to
 * pull connected tables level and cut crossings; columns are centred vertically.
 * @param sizes size of each table by name
 * @returns box of each table by name
 */
export function layout(schema: Schema, sizes: Map<string, Size>): Map<string, Box> {
  const names = schema.tables.map((t) => t.name);
  const n = names.length;
  const boxes = new Map<string, Box>();
  if (n === 0) return boxes;

  const index = new Map(names.map((name, i) => [name, i]));
  const parents: number[][] = names.map(() => []);
  const neighbours: Set<number>[] = names.map(() => new Set());
  for (const ref of schema.refs) {
    const child = index.get(ref.fromTable);
    const parent = index.get(ref.toTable);
    if (child === undefined || parent === undefined || child === parent) continue;
    parents[child].push(parent);
    neighbours[child].add(parent);
    neighbours[parent].add(child);
  }

  // Column = longest chain to a referenced table. An FK cycle stops where it closes.
  const column = new Array<number>(n).fill(0);
  const state = new Array<'new' | 'visiting' | 'done'>(n).fill('new');
  const depth = (i: number): number => {
    if (state[i] === 'done') return column[i];
    if (state[i] === 'visiting') return 0;
    state[i] = 'visiting';
    for (const p of parents[i]) column[i] = Math.max(column[i], depth(p) + 1);
    state[i] = 'done';
    return column[i];
  };
  for (let i = 0; i < n; i++) depth(i);

  const columns: number[][] = Array.from({ length: Math.max(...column) + 1 }, () => []);
  for (let i = 0; i < n; i++) columns[column[i]].push(i);

  // Reorder each column by its neighbours' mean row. Rows are renumbered after
  // every column so the next column sorts against the new order.
  const row = new Array<number>(n).fill(0);
  const renumber = (c: number[]) => c.forEach((i, r) => (row[i] = r));
  columns.forEach(renumber);
  const meanRow = (i: number) => {
    if (neighbours[i].size === 0) return row[i];
    let sum = 0;
    for (const j of neighbours[i]) sum += row[j];
    return sum / neighbours[i].size;
  };
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (const c of columns) {
      const key = new Map(c.map((i) => [i, meanRow(i)]));
      c.sort((a, b) => key.get(a)! - key.get(b)! || row[a] - row[b]);
      renumber(c);
    }
  }

  const size = (i: number) => sizes.get(names[i]) ?? { w: 0, h: 0 };
  const width = columns.map((c) => Math.max(...c.map((i) => size(i).w)));
  const height = columns.map((c) => c.reduce((s, i) => s + size(i).h, 0) + ROW_GAP * (c.length - 1));
  const tallest = Math.max(...height);

  let x = 0;
  columns.forEach((c, ci) => {
    let y = (tallest - height[ci]) / 2;
    for (const i of c) {
      boxes.set(names[i], { x, y, ...size(i) });
      y += size(i).h + ROW_GAP;
    }
    x += width[ci] + COL_GAP;
  });
  return boxes;
}
