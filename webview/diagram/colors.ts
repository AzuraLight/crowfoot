/** Header colours, one per name prefix. */
const PALETTE = [
  '#4ea1ff', // blue
  '#3fb950', // green
  '#bc7cf0', // purple
  '#ff9d4e', // orange
  '#e3c04e', // yellow
  '#ff6b6b', // red
  '#2ec9c9', // teal
  '#f06caa', // pink
  '#9d8cff', // indigo
  '#7ec96f', // lime
];

/** Colour for a name without a prefix. */
export const DEFAULT_COLOR = '#8aa0b6';

/**
 * Header colour of a table, from its name prefix (the text before the first `_`),
 * so tables in one group share a colour. A stable hash (FNV-1a) of the prefix
 * picks the palette entry; a name without a prefix gets {@link DEFAULT_COLOR}.
 */
export function prefixColor(name: string): string {
  const prefix = name.split('_')[0];
  if (!prefix || prefix === name) return DEFAULT_COLOR;
  let h = 0x811c9dc5;
  for (let i = 0; i < prefix.length; i++) {
    h ^= prefix.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return PALETTE[(h >>> 0) % PALETTE.length];
}
