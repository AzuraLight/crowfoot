/**
 * SQL text → tokens. Comments are dropped; strings and quoted identifiers
 * become single tokens so their contents never look like SQL.
 * @module
 */

export interface Token {
  kind: 'word' | 'quoted' | 'string' | 'punct';
  /** word: as written · quoted/string: contents with doubled quotes undone · punct: the character */
  text: string;
  /** Offset of the first character in the source. */
  start: number;
  /** Offset after the last character in the source. */
  end: number;
}

/** Opening quote → closing quote, for strings and quoted identifiers. */
const CLOSE: Record<string, string> = { "'": "'", '`': '`', '"': '"', '[': ']' };
const WORD = /[\p{L}\p{N}_$]/u;

/**
 * Splits SQL into tokens, skipping whitespace, `-- …` line comments and `/* … *\/` block comments.
 * An unterminated comment, string or quoted identifier runs to the end of the text.
 */
export function scan(sql: string): Token[] {
  const tokens: Token[] = [];
  const n = sql.length;
  let i = 0;
  while (i < n) {
    const c = sql[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '-' && sql[i + 1] === '-') {
      const eol = sql.indexOf('\n', i);
      i = eol < 0 ? n : eol + 1;
    } else if (c === '/' && sql[i + 1] === '*') {
      const close = sql.indexOf('*/', i + 2);
      i = close < 0 ? n : close + 2;
    } else if (c in CLOSE) {
      const close = CLOSE[c];
      const start = i;
      let text = '';
      i++;
      while (i < n) {
        if (sql[i] === close) {
          if (sql[i + 1] === close) {
            text += close;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        text += sql[i];
        i++;
      }
      tokens.push({ kind: c === "'" ? 'string' : 'quoted', text, start, end: i });
    } else if (WORD.test(c)) {
      const start = i;
      while (i < n && WORD.test(sql[i])) i++;
      tokens.push({ kind: 'word', text: sql.slice(start, i), start, end: i });
    } else {
      tokens.push({ kind: 'punct', text: c, start: i, end: i + 1 });
      i++;
    }
  }
  return tokens;
}
