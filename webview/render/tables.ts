import type { Table } from '../../src/parser/model.ts';
import { prefixColor } from '../diagram/colors.ts';
import type { Box } from '../diagram/layout.ts';
import {
  fitText, HEADER_H, KEY_GAP, KEY_W, NAME_GAP, PAD_X, ROW_H, STRIP_H, TITLE_H, type TextWidth,
} from '../diagram/metrics.ts';
import { el } from './svg.ts';
import { attachTip } from './tooltip.ts';

const measureContext = document.createElement('canvas').getContext('2d')!;
const fontFamily = getComputedStyle(document.body).fontFamily || 'sans-serif';

/** Measures text with the page's font on a canvas. */
export const textWidth: TextWidth = (text, size, bold = false) => {
  measureContext.font = `${bold ? '700 ' : ''}${size}px ${fontFamily}`;
  return measureContext.measureText(text).width;
};

/** Adds a vertically centred `<text>` holding `content` and returns it. */
function text(parent: Element, attrs: Record<string, string | number>, content: string) {
  const t = el('text', { 'dominant-baseline': 'central', ...attrs }, parent);
  t.textContent = content;
  return t;
}

/** Key icon in a {@link KEY_W} square whose left edge is `x`, centred on `y`. */
function keyIcon(parent: Element, x: number, y: number) {
  const g = el('g', { class: 'key-icon', transform: `translate(${x},${y - KEY_W / 2})` }, parent);
  el('circle', { cx: 4, cy: 7, r: 3 }, g);
  el('path', { d: 'M7 7 H13 M11 7 V10 M13 7 V9' }, g);
}

/** Moves a table's group to the top-left corner of `box`. */
export function placeTable(g: SVGGElement, box: Box) {
  g.setAttribute('transform', `translate(${box.x},${box.y})`);
}

/**
 * Draws one table: a strip in the name-prefix colour, the name, then a row per
 * column with the name on the left and [key icon] type on the right. Primary-key
 * names are bold; foreign-key names and types are in the relation colour.
 * Returns the table's group, placed with {@link placeTable}.
 */
export function renderTable(parent: Element, t: Table, box: Box): SVGGElement {
  const g = el('g', { class: 'table-box' }, parent);
  placeTable(g, box);
  el('rect', { class: 'table-bg', width: box.w, height: box.h, rx: 6 }, g);
  const color = prefixColor(t.name);
  el('path', {
    class: color === undefined ? 'table-strip' : `table-strip strip-${color}`,
    d: `M0 6 a6 6 0 0 1 6 -6 H${box.w - 6} a6 6 0 0 1 6 6 V${STRIP_H} H0 Z`,
  }, g);
  el('rect', { class: 'table-header', y: STRIP_H, width: box.w, height: TITLE_H }, g);
  const title = text(g, { class: 'table-title', x: PAD_X, y: STRIP_H + TITLE_H / 2 + 1 }, t.name);
  if (t.comment) {
    title.classList.add('has-comment');
    attachTip(title, `${t.name}\n\n${t.comment}`);
  }

  t.columns.forEach((c, i) => {
    const y = HEADER_H + i * ROW_H;
    if (i > 0) el('line', { class: 'row-sep', x1: 0, y1: y, x2: box.w, y2: y }, g);
    const row = el('g', { class: 'col-row' }, g);
    el('rect', { class: 'row-hit', x: 1, y, width: box.w - 2, height: ROW_H }, row);
    const mid = y + ROW_H / 2;
    const role = [c.pk ? 'pk' : '', c.fk ? 'fk' : ''].join(' ');
    text(row, { class: `col-name ${role}`, x: PAD_X, y: mid }, c.name);
    const key = c.pk ? KEY_W + KEY_GAP : 0;
    // Cut to the room the name leaves; the tooltip keeps the whole type.
    const type = fitText(c.type, box.w - PAD_X * 2 - textWidth(c.name, 12, c.pk) - NAME_GAP - key, 11, textWidth);
    text(row, { class: `col-type ${role}`, x: box.w - PAD_X, y: mid, 'text-anchor': 'end' }, type);
    if (c.pk) keyIcon(row, box.w - PAD_X - textWidth(type, 11) - KEY_GAP - KEY_W, mid);
    const tip = [`${c.name}  ${c.type}`, c.nullable ? 'NULL' : 'NOT NULL'];
    if (c.comment) tip.push('', c.comment);
    attachTip(row, tip.join('\n'));
  });
  return g;
}
