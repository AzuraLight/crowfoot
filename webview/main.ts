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
import { boundsOf, fitView } from './diagram/view.ts';
import { makeDraggable } from './render/drag.ts';
import { renderEdge } from './render/edges.ts';
import { exportSvg, toPng, type Picture } from './render/export.ts';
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
/** The current drawing for export; set by {@link draw}. */
let picture: () => Picture | undefined = () => undefined;
/** Schema of the current drawing, redrawn by the reset button. */
let current: Schema | undefined;

/** Count texts translated by the extension, with `{0}` and `{1}` for the numbers. */
interface Strings {
  stats: string;
  matches: string;
}
let strings: Strings = { stats: '', matches: '' };

/** `template` with each `{i}` replaced by `args[i]`. */
function fill(template: string, ...args: number[]): string {
  return template.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)]));
}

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

  /** Line layer under the table layer, both appended to `parent`. */
  const layers = (parent: Element) => ({
    edgeLayer: el('g', { class: 'edge-layer' }, parent),
    tableLayer: el('g', { class: 'table-layer' }, parent),
  });
  /** Draws every table at its box into `layer`, returning their groups in schema order. */
  const drawTables = (layer: SVGGElement) => schema.tables.map((t) => renderTable(layer, t, boxes.get(t.name)!));
  /** Draws every relation along its routed path into `layer`, returning their groups in schema order. */
  const drawLines = (layer: SVGGElement) =>
    schema.refs.map((r, i) => renderEdge(layer, r, tables.get(r.fromTable)!, paths[i]));

  root.replaceChildren();
  const { edgeLayer, tableLayer } = layers(root);
  const groups = new Map<Box, SVGGElement>();
  drawTables(tableLayer).forEach((g, i) => groups.set(boxes.get(schema.tables[i].name)!, g));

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
      ? fill(strings.matches, match.tables.size, schema.tables.length)
      : fill(strings.stats, schema.tables.length, schema.refs.length);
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
    const bounds = boundsOf(
      [...boxes].filter(([n]) => !only || only.tables.has(n)).map(([, b]) => b),
      paths.filter((_, i) => !only || only.edges.has(i)).flat(),
    );
    if (!bounds) return;
    const rect = svg.getBoundingClientRect();
    viewport.set(fitView(bounds, rect.width, rect.height), animate);
  };

  /** The whole diagram as a file: every table and line, none of the on-screen states. */
  picture = () => {
    const bounds = boundsOf([...boxes.values()], paths.flat());
    if (!bounds) return undefined;
    return exportSvg((parent) => {
      const out = layers(parent);
      drawLines(out.edgeLayer);
      drawTables(out.tableLayer);
    }, bounds);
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
    edgeGroups = drawLines(edgeLayer);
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
document.getElementById('export-svg')!.addEventListener('click', () => {
  const p = picture();
  if (p) vscode.postMessage({ type: 'export', format: 'svg', data: p.svg });
});
document.getElementById('export-png')!.addEventListener('click', async () => {
  const p = picture();
  if (p) vscode.postMessage({ type: 'export', format: 'png', data: await toPng(p) });
});
// The extension writes the data dictionary from the schema it parsed.
document.getElementById('export-md')!.addEventListener('click', () => {
  if (current?.tables.length) vscode.postMessage({ type: 'export', format: 'md' });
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
  if (event.data?.type !== 'schema') return;
  strings = event.data.strings;
  draw(event.data.schema, event.data.layout);
});

vscode.postMessage({ type: 'ready' });
