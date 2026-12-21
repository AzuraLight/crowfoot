import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardinality } from '../../webview/diagram/cardinality.ts';
import type { Column, Ref, Table } from '../../src/parser/model.ts';

const col = (name: string, extra: Partial<Column> = {}): Column =>
  ({ name, type: 'int', pk: false, fk: false, nullable: true, ...extra });
const ref = (fromCols: string[]): Ref => ({ fromTable: 'child', fromCols, toTable: 'parent', toCols: ['id'] });

test('FK that is not the primary key, NOT NULL: many, mandatory', () => {
  const child: Table = { name: 'child', columns: [col('id', { pk: true, nullable: false }), col('parent_id', { nullable: false })] };
  assert.deepEqual(cardinality(ref(['parent_id']), child), { many: true, optional: false });
});

test('nullable FK column: optional', () => {
  const child: Table = { name: 'child', columns: [col('id', { pk: true, nullable: false }), col('parent_id')] };
  assert.deepEqual(cardinality(ref(['parent_id']), child), { many: true, optional: true });
});

test('FK columns are exactly the primary key: one', () => {
  const child: Table = { name: 'child', columns: [col('id', { pk: true, fk: true, nullable: false })] };
  assert.deepEqual(cardinality(ref(['id']), child), { many: false, optional: false });
});

test('FK covering only part of a composite primary key: many', () => {
  const child: Table = {
    name: 'child',
    columns: [col('order_id', { pk: true, nullable: false }), col('line_no', { pk: true, nullable: false })],
  };
  assert.deepEqual(cardinality(ref(['order_id']), child), { many: true, optional: false });
});
