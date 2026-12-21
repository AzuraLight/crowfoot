import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearAround } from '../../webview/diagram/clear.ts';

const box = (x: number, y: number, w = 100, h = 100) => ({ x, y, w, h });

test('a table at least 20 away is left alone', () => {
  const other = box(120, 0);
  clearAround(box(0, 0), [other]);
  assert.deepEqual(other, box(120, 0));
});

test('an overlapping table moves along the shorter axis, away from the dragged one, to 20 apart', () => {
  const right = box(90, 30); // x overlap 10, y overlap 70: shorter move is along x
  const below = box(30, 90); // y overlap 10: shorter move is along y
  const left = box(-90, 30);
  const moved = box(0, 0);
  clearAround(moved, [right]);
  clearAround(moved, [below]);
  clearAround(moved, [left]);
  assert.deepEqual(right, box(120, 30));
  assert.deepEqual(below, box(30, 120));
  assert.deepEqual(left, box(-120, 30));
  assert.deepEqual(moved, box(0, 0));
});

test('a pushed table pushes the table it reaches', () => {
  const first = box(90, 0);
  const second = box(200, 0); // 10 from first after nothing moves; overlaps once first is pushed
  clearAround(box(0, 0), [first, second]);
  assert.deepEqual(first, box(120, 0));
  assert.deepEqual(second, box(240, 0));
});

test('the dragged table is skipped when it is also in the list', () => {
  const moved = box(0, 0);
  const other = box(90, 0);
  clearAround(moved, [moved, other]);
  assert.deepEqual(moved, box(0, 0));
  assert.deepEqual(other, box(120, 0));
});
