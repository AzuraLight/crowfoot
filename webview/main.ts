/**
 * Webview entry: receives the schema from the extension and draws the diagram.
 * `diagram/` computes geometry without touching the page; `render/` draws it.
 * @module
 */

import type { Schema } from '../src/parser/model.ts';
import { clearAround } from './diagram/clear.ts';
import { nameMatches, neighbors, searchMatches } from './diagram/filter.ts';
import { layout, type Box } from './diagram/layout.ts';
import { rowY, tableSize } from './diagram/metrics.ts';
import { nudge } from './diagram/nudge.ts';
import { route, type Link, type Point } from './diagram/route.ts';
import { fitView } from './diagram/view.ts';
import { makeDraggable } from './render/drag.ts';
import { renderEdge } from './render/edges.ts';
import { el } from './render/svg.ts';
import { placeTable, renderTable, textWidth } from './render/tables.ts';
import { Viewport } from './render/viewport.ts';

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscode = acquireVsCodeApi();
const svg = document.getElementById('canvas') as unknown as SVGSVGElement;
const search = document.getElementById('search') as HTMLInputElement;
const stats = document.getElementById('stats')!;
const root = el('g', {}, svg);
const viewport = new Viewport(svg, root, () => {
  if (focused === undefined) return;
  focused = undefined;
  refresh();
  fit();
});
let fitted = false;
/** Table whose neighbours alone are shown, toggled by clicking it. Kept across redraws. */
let focused: string | undefined;
/** Search box text. */
let term = '';
/** Re-applies focus, search and hover to the current drawing; set by {@link draw}. */
let refresh = () => {};
/** Fits the view to what is shown in the current drawing; set by {@link draw}. */
let fit = (_animate?: boolean) => {};
/** Schema of the current drawing, redrawn by the reset button. */
let current: Schema | undefined;

/** Table name → top-left corner, as stored by the extension. */
type Saved = Record<string, { x: number; y: number }>;

/**
 * Lays out, routes and draws `schema`; tables found in `saved` go where they
 * were left. The first drawing is fitted to the panel.
 */
function draw(schema: Schema, saved: Saved = {}) {
  current = schema;
  const tables = new Map(schema.tables.map((t) => [t.name, t]));
  const boxes = layout(schema, new Map(schema.tables.map((t) => [t.name, tableSize(t, textWidth)])));
  for (const [name, b] of boxes) if (saved[name]) Object.assign(b, saved[name]);
  /** Sends every table's position to the extension to keep. */
  const save = () => {
    const out: Saved = {};
    for (const [name, b] of boxes) out[name] = { x: Math.round(b.x), y: Math.round(b.y) };
    vscode.postMessage({ type: 'saveLayout', layout: out });
  };

  root.replaceChildren();
  const edgeLayer = el('g', { class: 'edge-layer' }, root);
  const tableLayer = el('g', { class: 'table-layer' }, root);
  const groups = new Map<Box, SVGGElement>();
  for (const t of schema.tables) {
    const box = boxes.get(t.name)!;
    groups.set(box, renderTable(tableLayer, t, box));
  }

  let edgeGroups: SVGGElement[] = [];
  /** Table under the pointer (or being dragged), whose relations stand out. */
  let hovered: string | undefined;
  /** What the focus or the search leaves in view; everything when neither is on. */
  const shown = () => {
    if (focused !== undefined && tables.has(focused)) return { focus: neighbors(schema.refs, focused) };
    if (!term.trim()) return {};
    const match = searchMatches(schema.tables, term.trim());
    const edges = new Set(schema.refs.flatMap((r, i) => (match.has(r.fromTable) && match.has(r.toTable) ? [i] : [])));
    return { match: { tables: match, edges } };
  };
  /**
   * Applies focus, search and hover to the drawing. A focus hides what is not
   * next to the focused table; a search fades non-matching tables and marks the
   * matching column rows; otherwise the hovered table's relations stand out.
   */
  refresh = () => {
    const { focus, match } = shown();
    const hover = focus || match || hovered === undefined ? undefined : neighbors(schema.refs, hovered);
    for (const t of schema.tables) {
      const g = groups.get(boxes.get(t.name)!)!;
      g.classList.toggle('focused', !!focus && t.name === focused);
      g.classList.toggle('hidden', !!focus && !focus.tables.has(t.name));
      g.classList.toggle('faded', !!match && !match.tables.has(t.name));
      g.classList.toggle('dim', !!hover && !hover.tables.has(t.name));
      g.querySelectorAll('.col-row').forEach((row, i) => {
        row.classList.toggle('col-match', !!match?.tables.has(t.name) && nameMatches(t.columns[i].name, term.trim()));
      });
    }
    stats.textContent = match
      ? `${match.tables.size} / ${schema.tables.length} matched`
      : `${schema.tables.length} tables · ${schema.refs.length} relations`;
    edgeGroups.forEach((e, i) => {
      e.classList.toggle('hidden', !!focus && !focus.edges.has(i));
      e.classList.toggle('faded', !!match && !match.edges.has(i));
      e.classList.toggle('active', !!hover?.edges.has(i));
      e.classList.toggle('dim', !!hover && !hover.edges.has(i));
    });
  };
  /**
   * Fits the view to the tables and relations the focus or the search leaves in
   * view, gliding there unless `animate` is false (the first drawing).
   */
  fit = (animate = true) => {
    const { focus, match } = shown();
    const only = focus ?? match;
    const shownBoxes = [...boxes].filter(([n]) => !only || only.tables.has(n)).map(([, b]) => b);
    if (shownBoxes.length === 0) return;
    const points = paths.filter((_, i) => !only || only.edges.has(i)).flat();
    const xs = shownBoxes.flatMap((b) => [b.x, b.x + b.w]).concat(points.map((p) => p.x));
    const ys = shownBoxes.flatMap((b) => [b.y, b.y + b.h]).concat(points.map((p) => p.y));
    const bounds = { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
    const rect = svg.getBoundingClientRect();
    viewport.set(fitView(bounds, rect.width, rect.height), animate);
  };

  let paths: Point[][] = [];
  /** Routes and draws every relation from the tables' current places. */
  const drawEdges = () => {
    const links: Link[] = schema.refs.map((r) => {
      const [from, to] = [boxes.get(r.fromTable)!, boxes.get(r.toTable)!];
      return {
        from,
        fromY: rowY(tables.get(r.fromTable)!, from, r.fromCols[0]),
        to,
        toY: rowY(tables.get(r.toTable)!, to, r.toCols[0]),
      };
    });
    paths = nudge(route([...boxes.values()], links));
    edgeLayer.replaceChildren();
    edgeGroups = schema.refs.map((r, i) => renderEdge(edgeLayer, r, tables.get(r.fromTable)!, paths[i]));
    refresh();
  };
  drawEdges();

  // While a table is dragged, the others are put back where they were when the
  // drag began and pushed clear of it again, so pushes do not pile up.
  let origin = new Map<Box, { x: number; y: number }>();
  const start = () => {
    origin = new Map([...groups.keys()].map((b) => [b, { x: b.x, y: b.y }]));
  };
  for (const t of schema.tables) {
    const box = boxes.get(t.name)!;
    const g = groups.get(box)!;
    g.addEventListener('pointerenter', () => {
      hovered = t.name;
      refresh();
    });
    g.addEventListener('pointerleave', () => {
      hovered = undefined;
      refresh();
    });
    const move = () => {
      const others = [...groups.keys()].filter((b) => b !== box);
      for (const b of others) Object.assign(b, origin.get(b));
      clearAround(box, others);
      for (const [b, bg] of groups) placeTable(bg, b);
      hovered = t.name;
      drawEdges();
    };
    const click = () => {
      focused = focused === t.name ? undefined : t.name;
      refresh();
      fit();
    };
    makeDraggable(g, box, viewport, start, move, save, click);
  }

  if (fitted || boxes.size === 0) return;
  fit(false);
  fitted = true;
}

document.getElementById('fit')!.addEventListener('click', () => fit());
// Forgets the dragged positions and lays the tables out afresh.
document.getElementById('reset')!.addEventListener('click', () => {
  if (!current) return;
  vscode.postMessage({ type: 'clearLayout' });
  draw(current);
  fit();
});
search.addEventListener('input', () => {
  term = search.value;
  refresh();
});
// Fitting on every keystroke would jump around, so Enter does it (nothing when no table matches).
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && term.trim()) fit();
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || (focused === undefined && term === '')) return;
  focused = undefined;
  term = search.value = '';
  refresh();
  fit();
});

window.addEventListener('message', (event: MessageEvent) => {
  if (event.data?.type === 'schema') draw(event.data.schema, event.data.layout);
});

vscode.postMessage({ type: 'ready' });
