/**
 * Table box geometry, shared by sizing, routing and drawing.
 * @module
 */

import type { Table } from '../../src/parser/model.ts';
import type { Box, Size } from './layout.ts';

/** Coloured strip on top of the header. */
export const STRIP_H = 8;
/** Header area holding the table name, below the strip. */
export const TITLE_H = 28;
export const HEADER_H = STRIP_H + TITLE_H;
export const ROW_H = 22;
export const PAD_X = 10;
/** Primary-key icon, drawn just before the type. */
export const KEY_W = 14;
export const KEY_GAP = 4;
/** Space between a column's name and its [key icon] type. */
export const NAME_GAP = 16;
const MIN_W = 170;
const MAX_W = 360;

/** Measures text in pixels at a font size, optionally bold. */
export type TextWidth = (text: string, size: number, bold?: boolean) => number;

/** Box size that fits the title and every row, clamped to [{@link MIN_W}, {@link MAX_W}]. */
export function tableSize(t: Table, textWidth: TextWidth): Size {
  let w = textWidth(t.name, 13, true) + 28;
  for (const c of t.columns) {
    const key = c.pk ? KEY_W + KEY_GAP : 0;
    w = Math.max(w, textWidth(c.name, 12, c.pk) + NAME_GAP + key + textWidth(c.type, 11));
  }
  w = Math.round(Math.min(MAX_W, Math.max(MIN_W, w + PAD_X * 2)));
  return { w, h: HEADER_H + t.columns.length * ROW_H };
}

/**
 * `text` at `size` cut to at most `max` pixels, ending in `…` when cut, so a type
 * longer than a {@link MAX_W} box leaves room for its column's name.
 */
export function fitText(text: string, max: number, size: number, textWidth: TextWidth): string {
  if (textWidth(text, size) <= max) return text;
  let end = text.length;
  while (end > 0 && textWidth(`${text.slice(0, end)}…`, size) > max) end--;
  return `${text.slice(0, end)}…`;
}

/** Vertical centre of a column's row in `box`; the box middle when the column is unknown. */
export function rowY(t: Table, box: Box, column: string | undefined): number {
  const i = t.columns.findIndex((c) => c.name === column);
  return i < 0 ? box.y + box.h / 2 : box.y + HEADER_H + (i + 0.5) * ROW_H;
}
