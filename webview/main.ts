/**
 * Webview entry: receives the schema from the extension and draws the diagram.
 * `diagram/` computes geometry without touching the page; `render/` draws it.
 * @module
 */

import type { Schema } from '../src/parser/model.ts';
import { clearAround } from './diagram/clear.ts';
import { layout, type Box } from './diagram/layout.ts';
import { rowY, tableSize } from './diagram/metrics.ts';
import { nudge } from './diagram/nudge.ts';
import { route, type Link, type Point } from './diagram/route.ts';
import { fitView } from './diagram/view.ts';
import { makeDraggable } from './render/drag.ts';
import { renderEdge } from './render/edges.ts';
import { el } from './render/svg.ts';
import { renderTable, textWidth } from './render/tables.ts';
import { Viewport } from './render/viewport.ts';

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscode = acquireVsCodeApi();
const svg = document.getElementById('canvas') as unknown as SVGSVGElement;
const root = el('g', {}, svg);
const viewport = new Viewport(svg, root);
let fitted = false;

/** Lays out, routes and draws `schema`; the first drawing is fitted to the panel. */
function draw(schema: Schema) {
  const tables = new Map(schema.tables.map((t) => [t.name, t]));
  const boxes = layout(schema, new Map(schema.tables.map((t) => [t.name, tableSize(t, textWidth)])));

  root.replaceChildren();
  const edgeLayer = el('g', { class: 'edge-layer' }, root);
  const tableLayer = el('g', { class: 'table-layer' }, root);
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
    schema.refs.forEach((r, i) => renderEdge(edgeLayer, r, tables.get(r.fromTable)!, paths[i]));
  };
  drawEdges();
  const groups = new Map<Box, SVGGElement>();
  for (const t of schema.tables) {
    const box = boxes.get(t.name)!;
    groups.set(box, renderTable(tableLayer, t, box));
  }
  // While a table is dragged, the others are put back where they were when the
  // drag began and pushed clear of it again, so pushes do not pile up.
  let origin = new Map<Box, { x: number; y: number }>();
  for (const [box, g] of groups) {
    const start = () => {
      origin = new Map([...groups.keys()].map((b) => [b, { x: b.x, y: b.y }]));
    };
    const move = () => {
      const others = [...groups.keys()].filter((b) => b !== box);
      for (const b of others) Object.assign(b, origin.get(b));
      clearAround(box, others);
      for (const [b, bg] of groups) bg.setAttribute('transform', `translate(${b.x},${b.y})`);
      drawEdges();
    };
    makeDraggable(g, box, viewport, start, move);
  }

  if (fitted || boxes.size === 0) return;
  const points = paths.flat();
  const xs = [...boxes.values()].flatMap((b) => [b.x, b.x + b.w]).concat(points.map((p) => p.x));
  const ys = [...boxes.values()].flatMap((b) => [b.y, b.y + b.h]).concat(points.map((p) => p.y));
  const bounds = { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  const rect = svg.getBoundingClientRect();
  viewport.set(fitView(bounds, rect.width, rect.height));
  fitted = true;
}

window.addEventListener('message', (event: MessageEvent) => {
  if (event.data?.type === 'schema') draw(event.data.schema);
});

vscode.postMessage({ type: 'ready' });
