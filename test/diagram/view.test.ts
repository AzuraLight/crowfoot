import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitView, zoomAt } from '../../webview/diagram/view.ts';

test('fit: a large diagram is scaled down to the screen less 50 padding, centred horizontally, at the top', () => {
  const view = fitView({ minX: 0, minY: 0, maxX: 2000, maxY: 500 }, 1100, 700);
  assert.equal(view.k, 0.5); // 1000 / 2000 is smaller than 600 / 500
  assert.equal(view.x, 50);
  assert.equal(view.y, 50);
});

test('fit: a small diagram is not enlarged past 1.5 and sits centred', () => {
  const view = fitView({ minX: 100, minY: 20, maxX: 300, maxY: 120 }, 1100, 700);
  assert.equal(view.k, 1.5);
  assert.equal(view.x, 50 - 100 * 1.5 + (1000 - 200 * 1.5) / 2);
  assert.equal(view.y, 50 - 20 * 1.5);
});

test('fit: never zooms out past 0.2', () => {
  assert.equal(fitView({ minX: 0, minY: 0, maxX: 100000, maxY: 10 }, 1100, 700).k, 0.2);
});

test('zoom keeps the point under the cursor in place', () => {
  const before = { k: 1, x: 10, y: 20 };
  const after = zoomAt(before, 300, 200, 2);
  const diagramX = (300 - before.x) / before.k;
  const diagramY = (200 - before.y) / before.k;
  assert.equal(after.k, 2);
  assert.equal(diagramX * after.k + after.x, 300);
  assert.equal(diagramY * after.k + after.y, 200);
});

test('zoom stays within 0.2 and 2.5', () => {
  assert.equal(zoomAt({ k: 2.4, x: 0, y: 0 }, 0, 0, 1.1).k, 2.5);
  assert.equal(zoomAt({ k: 0.21, x: 0, y: 0 }, 0, 0, 1 / 1.1).k, 0.2);
});
