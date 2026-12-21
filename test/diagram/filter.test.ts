import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Ref, Table } from '../../src/parser/model.ts';
import { nameMatches, neighbors, searchMatches } from '../../webview/diagram/filter.ts';

const ref = (fromTable: string, toTable: string): Ref => ({ fromTable, fromCols: ['x'], toTable, toCols: ['id'] });
const table = (name: string, ...cols: string[]): Table => ({
  name,
  columns: cols.map((c) => ({ name: c, type: 'int', pk: false, fk: false, nullable: true })),
});

test('neighbors: the table, both sides of its relations, and those relations only', () => {
  const refs = [ref('orders', 'users'), ref('items', 'orders'), ref('items', 'products')];
  assert.deepEqual(neighbors(refs, 'orders'), { tables: new Set(['orders', 'users', 'items']), edges: new Set([0, 1]) });
  assert.deepEqual(neighbors(refs, 'lonely'), { tables: new Set(['lonely']), edges: new Set() });
});

test('search: table or column name contains the term, case ignored', () => {
  const tables = [table('Users', 'id'), table('orders', 'USER_ID'), table('items', 'price')];
  assert.deepEqual(searchMatches(tables, 'user'), new Set(['Users', 'orders']));
  assert.deepEqual(searchMatches(tables, 'USER'), new Set(['Users', 'orders']));
  assert.deepEqual(searchMatches(tables, 'zzz'), new Set());
});

test('neighbors: a self-reference and two relations to the same table each count once per table', () => {
  const refs = [ref('emp', 'emp'), ref('emp', 'dept'), ref('emp', 'dept')];
  assert.deepEqual(neighbors(refs, 'emp'), { tables: new Set(['emp', 'dept']), edges: new Set([0, 1, 2]) });
  assert.deepEqual(neighbors(refs, 'dept'), { tables: new Set(['dept', 'emp']), edges: new Set([1, 2]) });
});

test('search: the term is plain text, not a pattern; non-Latin names match as written', () => {
  assert.equal(nameMatches('order_items', 'r_i'), true);
  assert.equal(nameMatches('orderXitems', 'r_i'), false);
  assert.equal(nameMatches('order.items', '.'), true);
  assert.equal(nameMatches('orders', '.'), false);
  assert.equal(nameMatches('사용자_정보', '사용자'), true);
  assert.equal(nameMatches('ÜBER', 'über'), true);
});

test('search: an empty term matches every table (the caller skips searching then)', () => {
  assert.deepEqual(searchMatches([table('a'), table('b')], ''), new Set(['a', 'b']));
  assert.deepEqual(searchMatches([], 'a'), new Set());
});
