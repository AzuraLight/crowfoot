/**
 * Number of header colours: VS Code's chart colours blue, green, purple, orange, yellow and red,
 * styled as `.strip-0` … `.strip-5` in media/style.css.
 */
const COLORS = 6;

/**
 * Header colour of a table, from its name prefix (the text before the first `_`),
 * so tables in one group share a colour. A stable hash (FNV-1a) of the prefix
 * picks the colour number; a name without a prefix gets undefined.
 */
export function prefixColor(name: string): number | undefined {
  const prefix = name.split('_')[0];
  if (!prefix || prefix === name) return undefined;
  let h = 0x811c9dc5;
  for (let i = 0; i < prefix.length; i++) {
    h ^= prefix.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % COLORS;
}
