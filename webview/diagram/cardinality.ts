import type { Ref, Table } from '../../src/parser/model.ts';

/**
 * Crow's-foot reading of a relation's child (FK) end. The parent end is always "exactly one".
 * @param child the table holding the foreign key
 * @returns `many` unless the FK columns are the child's whole primary key;
 *   `optional` when any FK column is nullable.
 */
export function cardinality(ref: Ref, child: Table): { many: boolean; optional: boolean } {
  const pk = child.columns.filter((c) => c.pk).map((c) => c.name);
  const isPk = pk.length === ref.fromCols.length && ref.fromCols.every((c) => pk.includes(c));
  const optional = ref.fromCols.some((n) => child.columns.find((c) => c.name === n)?.nullable === true);
  return { many: !isPk, optional };
}
