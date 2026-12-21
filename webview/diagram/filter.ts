/**
 * Which tables and relations a hover, a focus or a search leaves in view.
 * @module
 */

import type { Ref, Table } from '../../src/parser/model.ts';

/** `name`, the tables it is related to, and the indexes of those relations in `refs`. */
export function neighbors(refs: Ref[], name: string) {
  const tables = new Set([name]);
  const edges = new Set<number>();
  refs.forEach((r, i) => {
    if (r.fromTable !== name && r.toTable !== name) return;
    tables.add(r.fromTable).add(r.toTable);
    edges.add(i);
  });
  return { tables, edges };
}

/** Whether `name` contains `term`, case ignored. */
export function nameMatches(name: string, term: string): boolean {
  return name.toLowerCase().includes(term.toLowerCase());
}

/** Names of the tables whose name or a column name contains `term`, case ignored. */
export function searchMatches(tables: Table[], term: string): Set<string> {
  return new Set(
    tables
      .filter((t) => nameMatches(t.name, term) || t.columns.some((c) => nameMatches(c.name, term)))
      .map((t) => t.name),
  );
}
