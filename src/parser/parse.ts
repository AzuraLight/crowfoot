/**
 * SQL DDL → {@link Schema}. Reads only what the diagram needs: tables, columns
 * (name, type, nullability), primary keys, foreign keys and comments.
 * Everything else is skipped.
 * @module
 */

import type { Column, Ref, Schema, Table } from './model.ts';
import { scan } from './scanner.ts';

/** The first of these after a column's name ends its type. */
const TYPE_END = new Set([
  'AS', 'AUTO_INCREMENT', 'CHECK', 'COLLATE', 'COMMENT', 'CONSTRAINT', 'DEFAULT', 'GENERATED',
  'IDENTITY', 'KEY', 'NOT', 'NULL', 'ON', 'PRIMARY', 'REFERENCES', 'UNIQUE',
]);

/** Table-body entries that are neither columns nor PRIMARY/FOREIGN KEY. */
const SKIPPED_ENTRY = new Set(['CHECK', 'FULLTEXT', 'INDEX', 'KEY', 'SPATIAL', 'UNIQUE']);

const last = <T>(items: T[]): T => items[items.length - 1];

/**
 * Parses SQL DDL into tables and the references between them.
 * References to tables that are not in the text are dropped; names are matched
 * case-insensitively and reported as declared.
 * @param sql DDL text from any of MySQL, MariaDB, PostgreSQL, Oracle, SQLite or SQL Server.
 */
export function parse(sql: string): Schema {
  const t = scan(sql);
  const tables: Table[] = [];
  const refs: Ref[] = [];
  const byName = new Map<string, Table>();
  const pkNames = new Map<Table, string[]>();

  const word = (i: number, w: string) => t[i]?.kind === 'word' && t[i].text.toUpperCase() === w;
  const wordIn = (i: number, words: Set<string>) => t[i]?.kind === 'word' && words.has(t[i].text.toUpperCase());
  const punct = (i: number, c: string) => t[i]?.kind === 'punct' && t[i].text === c;
  const isName = (i: number) => t[i]?.kind === 'word' || t[i]?.kind === 'quoted';
  const findTable = (name: string) => byName.get(name.toLowerCase());
  const findColumn = (table: Table, name: string) =>
    table.columns.find((c) => c.name.toLowerCase() === name.toLowerCase());

  /**
   * Reads `a`, `a.b` or `a.b.c`.
   * @returns the dotted parts and the index after them, or undefined when no name is at `i`.
   */
  function readName(i: number): { parts: string[]; next: number } | undefined {
    if (!isName(i)) return undefined;
    const parts = [t[i].text];
    i++;
    while (punct(i, '.') && isName(i + 1)) {
      parts.push(t[i + 1].text);
      i += 2;
    }
    return { parts, next: i };
  }

  /**
   * @param i index of a `(`
   * @returns index of the matching `)`, or the token count when it is missing.
   */
  function closeParen(i: number): number {
    let depth = 0;
    for (; i < t.length; i++) {
      if (punct(i, '(')) depth++;
      else if (punct(i, ')') && --depth === 0) return i;
    }
    return t.length;
  }

  /** Indices in [from, to) outside any parentheses opened in that range, parentheses excluded. */
  function* topLevel(from: number, to: number): Generator<number> {
    let depth = 0;
    for (let i = from; i < to; i++) {
      if (punct(i, '(')) depth++;
      else if (punct(i, ')')) depth--;
      else if (depth === 0) yield i;
    }
  }

  /** Splits the token range [from, to) on top-level commas. */
  function split(from: number, to: number): [number, number][] {
    const parts: [number, number][] = [];
    let start = from;
    for (const i of topLevel(from, to)) {
      if (punct(i, ',')) {
        parts.push([start, i]);
        start = i + 1;
      }
    }
    if (start < to) parts.push([start, to]);
    return parts;
  }

  /**
   * Reads the first name of each entry in a parenthesised list: `(a ASC, b(10))` → `[a, b]`.
   * @param i index of the `(`
   */
  function readColumns(i: number): { cols: string[]; next: number } {
    const close = closeParen(i);
    const cols = split(i + 1, close)
      .filter(([a]) => isName(a))
      .map(([a]) => t[a].text);
    return { cols, next: close + 1 };
  }

  /** @returns the first index in [from, to) that passes `test`, or -1. */
  function indexOf(from: number, to: number, test: (i: number) => boolean): number {
    for (let i = from; i < to; i++) if (test(i)) return i;
    return -1;
  }

  /** @returns index where the statement running through `from` ends. */
  function statementEnd(from: number): number {
    const i = indexOf(from, t.length, (k) =>
      punct(k, ';') || word(k, 'GO') || word(k, 'CREATE') || word(k, 'ALTER') ||
      (word(k, 'COMMENT') && word(k + 1, 'ON')));
    return i < 0 ? t.length : i;
  }

  /** Reads `REFERENCES name [(cols)]` at `i`. */
  function readReference(i: number, to: number): { table: string; cols: string[] } | undefined {
    if (!word(i, 'REFERENCES')) return undefined;
    const name = readName(i + 1);
    if (!name) return undefined;
    const cols = name.next < to && punct(name.next, '(') ? readColumns(name.next).cols : [];
    return { table: last(name.parts), cols };
  }

  /**
   * Reads `[CONSTRAINT n] PRIMARY KEY … (cols)` or `[CONSTRAINT n] FOREIGN KEY … (cols) REFERENCES …`.
   * @returns false when [from, to) is not a constraint (so it is a column).
   */
  function readConstraint(tableName: string, from: number, to: number): boolean {
    let k = from;
    const named = word(k, 'CONSTRAINT');
    if (named) k += 2;
    const primary = word(k, 'PRIMARY') && word(k + 1, 'KEY');
    const foreign = word(k, 'FOREIGN') && word(k + 1, 'KEY');
    if (!primary && !foreign) return named || wordIn(k, SKIPPED_ENTRY);
    const open = indexOf(k + 2, to, (i) => punct(i, '('));
    if (open < 0) return true;
    const { cols, next } = readColumns(open);
    const table = findTable(tableName);
    if (primary && table) pkNames.set(table, cols);
    const ref = foreign ? readReference(next, to) : undefined;
    if (ref) refs.push({ fromTable: tableName, fromCols: cols, toTable: ref.table, toCols: ref.cols });
    return true;
  }

  /** Reads a column definition in [from, to) into `table`. */
  function readColumn(table: Table, from: number, to: number) {
    if (!isName(from)) return;
    let typeEnd = to;
    for (const i of topLevel(from + 1, to)) {
      if (wordIn(i, TYPE_END)) {
        typeEnd = i;
        break;
      }
    }
    // Type as written, with quoted names unquoted (`[int]`, `"int"` → `int`; array
    // marks such as `[]` and `[10]` stay) and gaps collapsed to one space, none
    // before `(` (`nchar (5)` → `nchar(5)`).
    let type = '';
    for (let k = from + 1; k < typeEnd; k++) {
      if (k > from + 1 && t[k].start > t[k - 1].end && !punct(k, '(')) type += ' ';
      const quotedName = t[k].kind === 'quoted' && /^[\p{L}_]/u.test(t[k].text);
      type += quotedName ? t[k].text : sql.slice(t[k].start, t[k].end);
    }
    const column: Column = { name: t[from].text, type, pk: false, fk: false, nullable: true };
    for (let i = typeEnd; i < to; i++) {
      if (word(i, 'NOT') && word(i + 1, 'NULL')) column.nullable = false;
      else if (word(i, 'PRIMARY') && word(i + 1, 'KEY')) column.pk = true;
      else if (word(i, 'COMMENT') && t[i + 1]?.kind === 'string') column.comment = t[i + 1].text;
      else if (word(i, 'REFERENCES')) {
        const ref = readReference(i, to);
        if (ref) refs.push({ fromTable: table.name, fromCols: [column.name], toTable: ref.table, toCols: ref.cols });
      }
    }
    if (column.pk) column.nullable = false;
    table.columns.push(column);
  }

  /** Reads `COMMENT [=] 'x'` in [from, to) as the table comment. */
  function readTableComment(table: Table | undefined, from: number, to: number) {
    const i = indexOf(from, to, (k) => word(k, 'COMMENT'));
    if (i < 0 || !table) return;
    const s = punct(i + 1, '=') ? i + 2 : i + 1;
    if (t[s]?.kind === 'string') table.comment = t[s].text;
  }

  /**
   * Reads `… TABLE [IF NOT EXISTS] name ( … ) [options]`. Temporary tables
   * (`TEMPORARY` / `TEMP`) are not part of the schema and are skipped.
   * @param i index after `CREATE`
   * @returns index to continue from.
   */
  function createTable(i: number): number {
    let temporary = false;
    for (; t[i]?.kind === 'word' && !word(i, 'TABLE'); i++) {
      if (word(i, 'TEMPORARY') || word(i, 'TEMP')) temporary = true;
    }
    if (!word(i, 'TABLE') || temporary) return i;
    i++;
    if (word(i, 'IF') && word(i + 1, 'NOT') && word(i + 2, 'EXISTS')) i += 3;
    const name = readName(i);
    if (!name || !punct(name.next, '(')) return i;
    const table: Table = { name: last(name.parts), columns: [] };
    tables.push(table);
    byName.set(table.name.toLowerCase(), table);
    const close = closeParen(name.next);
    for (const [a, b] of split(name.next + 1, close)) {
      if (!readConstraint(table.name, a, b)) readColumn(table, a, b);
    }
    const end = statementEnd(close + 1);
    readTableComment(table, close + 1, end);
    return end;
  }

  /**
   * Reads `[IF EXISTS] [ONLY] name COMMENT [=] 'x'` or `… ADD [CONSTRAINT n] PRIMARY/FOREIGN KEY …`.
   * @param i index after `ALTER TABLE`
   * @returns index to continue from.
   */
  function alterTable(i: number): number {
    if (word(i, 'IF') && word(i + 1, 'EXISTS')) i += 2;
    if (word(i, 'ONLY')) i++;
    const name = readName(i);
    if (!name) return i;
    const tableName = last(name.parts);
    const end = statementEnd(name.next);
    if (word(name.next, 'COMMENT')) readTableComment(findTable(tableName), name.next, end);
    for (const [a, b] of split(name.next, end)) {
      const add = indexOf(a, b, (k) => word(k, 'ADD'));
      if (add >= 0) readConstraint(tableName, add + 1, b);
    }
    return end;
  }

  /**
   * Reads `TABLE name IS 'x'` or `COLUMN table.column IS 'x'`.
   * @param i index after `COMMENT ON`
   * @returns index to continue from.
   */
  function commentOn(i: number): number {
    const kind = word(i, 'TABLE') ? 'table' : word(i, 'COLUMN') ? 'column' : undefined;
    const name = kind ? readName(i + 1) : undefined;
    if (!name || !word(name.next, 'IS') || t[name.next + 1]?.kind !== 'string') return i;
    const text = t[name.next + 1].text;
    const p = name.parts;
    if (kind === 'table') {
      const table = findTable(last(p));
      if (table) table.comment = text;
    } else if (p.length >= 2) {
      const table = findTable(p[p.length - 2]);
      const column = table && findColumn(table, last(p));
      if (column) column.comment = text;
    }
    return name.next + 2;
  }

  let i = 0;
  while (i < t.length) {
    if (word(i, 'CREATE')) i = createTable(i + 1);
    else if (word(i, 'ALTER') && word(i + 1, 'TABLE')) i = alterTable(i + 2);
    else if (word(i, 'COMMENT') && word(i + 1, 'ON')) i = commentOn(i + 2);
    else i++;
  }

  for (const [table, names] of pkNames) {
    for (const n of names) {
      const column = findColumn(table, n);
      if (column) {
        column.pk = true;
        column.nullable = false;
      }
    }
  }

  const resolved: Ref[] = [];
  for (const ref of refs) {
    const from = findTable(ref.fromTable);
    const to = findTable(ref.toTable);
    if (!from || !to) continue;
    const toCols = ref.toCols.length > 0 ? ref.toCols : to.columns.filter((c) => c.pk).map((c) => c.name);
    const fromColumns = ref.fromCols.map((n) => findColumn(from, n));
    for (const c of fromColumns) if (c) c.fk = true;
    resolved.push({
      fromTable: from.name,
      fromCols: fromColumns.map((c, k) => c?.name ?? ref.fromCols[k]),
      toTable: to.name,
      toCols: toCols.map((n) => findColumn(to, n)?.name ?? n),
    });
  }

  return { tables, refs: resolved };
}
