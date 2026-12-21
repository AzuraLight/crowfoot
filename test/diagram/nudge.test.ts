import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nudge } from '../../webview/diagram/nudge.ts';

const p = (x: number, y: number) => ({ x, y });

test('two routes sharing a vertical run are spread 4 apart around it; ends stay put', () => {
  const a = [p(0, 0), p(50, 0), p(50, 100), p(100, 100)];
  const b = [p(0, 20), p(50, 20), p(50, 80), p(100, 80)];
  const [na, nb] = nudge([a, b]);
  assert.deepEqual(na, [p(0, 0), p(48, 0), p(48, 100), p(100, 100)]);
  assert.deepEqual(nb, [p(0, 20), p(52, 20), p(52, 80), p(100, 80)]);
});

test('three routes sharing a horizontal run are spread to -4, 0, +4', () => {
  const route = (x1: number, x2: number) => [p(x1, 0), p(x1, 50), p(x2, 50), p(x2, 100)];
  const out = nudge([route(0, 100), route(10, 90), route(20, 80)]);
  assert.deepEqual(out.map((r) => r[1].y), [46, 50, 54]);
  assert.deepEqual(out.map((r) => r[2].y), [46, 50, 54]);
});

test('runs on the same line that do not overlap are left alone', () => {
  const a = [p(0, 0), p(50, 0), p(50, 40), p(100, 40)];
  const b = [p(0, 60), p(50, 60), p(50, 100), p(100, 100)];
  assert.deepEqual(nudge([a, b]), [a, b]);
});

test('first and last segments never move, even when they overlap', () => {
  const a = [p(0, 0), p(100, 0)];
  const b = [p(20, 0), p(80, 0)];
  assert.deepEqual(nudge([a, b]), [a, b]);
});
