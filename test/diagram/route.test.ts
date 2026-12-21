import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route, type Point } from '../../webview/diagram/route.ts';
import type { Box } from '../../webview/diagram/layout.ts';

const box = (x: number, y: number, w = 100, h = 60): Box => ({ x, y, w, h });

function bends(path: Point[]) {
  return path.length - 2;
}

function assertOrthogonal(path: Point[]) {
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    assert.ok(p.x === q.x || p.y === q.y, `segment ${i} is not horizontal or vertical`);
  }
}

// True when segment p–q passes through the inside of b.
function crosses(p: Point, q: Point, b: Box) {
  const [x1, x2] = [Math.min(p.x, q.x), Math.max(p.x, q.x)];
  const [y1, y2] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
  return x1 < b.x + b.w && x2 > b.x && y1 < b.y + b.h && y2 > b.y;
}

function assertAvoids(path: Point[], b: Box) {
  for (let i = 1; i < path.length; i++) {
    assert.ok(!crosses(path[i - 1], path[i], b), `segment ${i} passes through a table`);
  }
}

test('side by side on the same row: one straight line between facing sides', () => {
  const parent = box(0, 0);
  const child = box(180, 0);
  const [path] = route([parent, child], [{ from: child, fromY: 30, to: parent, toY: 30 }]);
  assert.deepEqual(path, [{ x: 180, y: 30 }, { x: 100, y: 30 }]);
});

test('side by side on different rows: two bends, all segments horizontal or vertical', () => {
  const parent = box(0, 0);
  const child = box(180, 100);
  const [path] = route([parent, child], [{ from: child, fromY: 120, to: parent, toY: 30 }]);
  assertOrthogonal(path);
  assert.deepEqual(path[0], { x: 180, y: 120 });
  assert.deepEqual(path[path.length - 1], { x: 100, y: 30 });
  assert.equal(bends(path), 2);
});

test('a table in between is routed around', () => {
  const parent = box(0, 0);
  const middle = box(180, 0);
  const child = box(360, 0);
  const [path] = route([parent, middle, child], [{ from: child, fromY: 30, to: parent, toY: 30 }]);
  assertOrthogonal(path);
  assertAvoids(path, middle);
  assert.deepEqual(path[0], { x: 360, y: 30 });
  assert.deepEqual(path[path.length - 1], { x: 100, y: 30 });
});

test('tables in one column: both ends leave the right side, neither table is crossed', () => {
  const parent = box(0, 0);
  const child = box(0, 104);
  const [path] = route([parent, child], [{ from: child, fromY: 130, to: parent, toY: 30 }]);
  assertOrthogonal(path);
  assertAvoids(path, parent);
  assertAvoids(path, child);
  assert.deepEqual(path[0], { x: 100, y: 130 });
  assert.deepEqual(path[path.length - 1], { x: 100, y: 30 });
});

test('self reference loops out of the right side', () => {
  const t = box(0, 0);
  const [path] = route([t], [{ from: t, fromY: 50, to: t, toY: 30 }]);
  assertOrthogonal(path);
  assertAvoids(path, t);
  assert.deepEqual(path[0], { x: 100, y: 50 });
  assert.deepEqual(path[path.length - 1], { x: 100, y: 30 });
});

test('an end boxed in by another table falls back to a plain orthogonal line', () => {
  const parent = box(0, 0);
  const child = box(130, 0);
  const blocker = box(110, 20, 10, 20); // covers the parent's stub
  const [path] = route([parent, child, blocker], [{ from: child, fromY: 30, to: parent, toY: 30 }]);
  assertOrthogonal(path);
  assert.deepEqual(path[0], { x: 130, y: 30 });
  assert.deepEqual(path[path.length - 1], { x: 100, y: 30 });
});
