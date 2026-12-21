/**
 * The Markdown data dictionary: per table its columns (type, key, NULL, comment)
 * and the relations it starts.
 * @module
 */

import type { Schema } from './parser/model.ts';

/** A table cell: `|` escaped and line breaks flattened, so the cell stays one cell. */
function cell(text: string | undefined): string {
  return (text ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

/** Data dictionary of `schema`, headed with `title` (the file name). */
export function dataDictionary(schema: Schema, title: string): string {
  const out = [`# ${title} — Data Dictionary`, '', `> ${schema.tables.length} tables · ${schema.refs.length} relations`, ''];
  for (const t of schema.tables) {
    out.push(`## ${t.name}`, '');
    if (t.comment) out.push(cell(t.comment), '');
    out.push('| Column | Type | Key | Null | Comment |', '|---|---|---|---|---|');
    for (const c of t.columns) {
      const key = [c.pk ? 'PK' : '', c.fk ? 'FK' : ''].filter(Boolean).join(',');
      out.push(`| ${cell(c.name)} | ${cell(c.type)} | ${key} | ${c.nullable ? 'YES' : 'NO'} | ${cell(c.comment)} |`);
    }
    const refs = schema.refs.filter((r) => r.fromTable === t.name);
    if (refs.length) {
      out.push('', '**Relations**', '');
      for (const r of refs) out.push(`- \`${r.fromCols.join(', ')}\` → \`${r.toTable}\` (\`${r.toCols.join(', ')}\`)`);
    }
    out.push('');
  }
  return out.join('\n');
}
