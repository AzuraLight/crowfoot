import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, type Size } from '../../webview/diagram/layout.ts';
import type { Schema } from '../../src/parser/model.ts';

// tables: names in declaration order · refs: [child, parent] pairs
function schema(tables: string[], refs: [string, string][] = []): Schema {
  return {
    tables: tables.map((name) => ({ name, columns: [] })),
    refs: refs.map(([fromTable, toTable]) => ({ fromTable, fromCols: [], toTable, toCols: [] })),
  };
}

const sizes = (entries: Record<string, Size>) => new Map(Object.entries(entries));

test('referenced tables go left; columns are spaced by width + 80 and centred vertically', () => {
  const boxes = layout(
    schema(['c', 'b', 'a'], [['b', 'a'], ['c', 'b']]),
    sizes({ a: { w: 100, h: 50 }, b: { w: 120, h: 80 }, c: { w: 90, h: 60 } }),
  );
  assert.deepEqual(boxes.get('a'), { x: 0, y: 15, w: 100, h: 50 });
  assert.deepEqual(boxes.get('b'), { x: 180, y: 0, w: 120, h: 80 });
  assert.deepEqual(boxes.get('c'), { x: 380, y: 10, w: 90, h: 60 });
});

test('tables in one column stack with a 44 gap', () => {
  const boxes = layout(schema(['p', 'q']), sizes({ p: { w: 100, h: 50 }, q: { w: 150, h: 30 } }));
  assert.deepEqual(boxes.get('p'), { x: 0, y: 0, w: 100, h: 50 });
  assert.deepEqual(boxes.get('q'), { x: 0, y: 94, w: 150, h: 30 });
});

test('rows are ordered so the two relations do not cross', () => {
  const s = { w: 100, h: 40 };
  const boxes = layout(
    schema(['p1', 'p2', 'c2', 'c1'], [['c2', 'p2'], ['c1', 'p1']]),
    sizes({ p1: s, p2: s, c1: s, c2: s }),
  );
  const y = (name: string) => boxes.get(name)!.y;
  assert.equal(y('p1') < y('p2'), y('c1') < y('c2'));
});

test('FK cycles and self references still place every table', () => {
  const s = { w: 100, h: 40 };
  const boxes = layout(schema(['a', 'b', 's'], [['a', 'b'], ['b', 'a'], ['s', 's']]), sizes({ a: s, b: s, s }));
  assert.equal(boxes.size, 3);
  for (const box of boxes.values()) assert.ok(Number.isFinite(box.x) && Number.isFinite(box.y));
});

test('empty schema gives no boxes', () => {
  assert.equal(layout(schema([]), new Map()).size, 0);
});
