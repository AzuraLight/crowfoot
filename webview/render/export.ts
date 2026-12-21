/**
 * The diagram as a standalone SVG file, and as a PNG drawn from it.
 * @module
 */

import type { Bounds } from '../diagram/view.ts';
import { el } from './svg.ts';

/**
 * Computed properties written onto every element as presentation attributes, so
 * the file looks the same without style.css. Attributes rather than `style`, which
 * the webview's Content Security Policy would refuse.
 */
const INLINE = [
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray',
  'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline',
];
/** Space around the diagram. */
const PAD = 40;
/** PNG pixels per diagram unit. */
const PNG_SCALE = 2;

/** An exported drawing. */
export interface Picture {
  /** The standalone SVG file's text. */
  svg: string;
  /** Size in diagram units, margin included; the PNG is {@link PNG_SCALE}× this. */
  width: number;
  height: number;
}

/**
 * Draws the diagram afresh with `paint` into a hidden SVG on the page — afresh, so
 * no hover, focus or search state and no transition half-way — copies each
 * element's computed style onto it, and returns it as a file showing `bounds`
 * plus {@link PAD}, on the editor background.
 */
export function exportSvg(paint: (parent: SVGGElement) => void, bounds: Bounds): Picture {
  const x = bounds.minX - PAD;
  const y = bounds.minY - PAD;
  const width = Math.round(bounds.maxX - bounds.minX + PAD * 2);
  const height = Math.round(bounds.maxY - bounds.minY + PAD * 2);

  // Computed styles need the elements on the page; hidden there, the drawing never shows.
  const scratch = el('svg', {}, document.body);
  scratch.style.position = 'fixed';
  scratch.style.visibility = 'hidden';
  const g = el('g', {}, scratch);
  paint(g);
  g.querySelectorAll('*').forEach((node) => {
    const style = getComputedStyle(node);
    for (const p of INLINE) {
      const v = style.getPropertyValue(p);
      // 'none' is kept: without fill:none a line's path fills in black
      if (v && v !== 'normal') node.setAttribute(p, v);
    }
  });

  const out = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  out.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  out.setAttribute('width', String(width));
  out.setAttribute('height', String(height));
  out.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  el('rect', { x, y, width, height, fill: getComputedStyle(document.body).backgroundColor }, out);
  out.appendChild(g);
  scratch.remove();
  return { svg: new XMLSerializer().serializeToString(out), width, height };
}

/** `picture` drawn at {@link PNG_SCALE}× as a `data:image/png;base64,` URL. */
export function toPng(picture: Picture): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = picture.width * PNG_SCALE;
      canvas.height = picture.height * PNG_SCALE;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(PNG_SCALE, PNG_SCALE);
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('the exported SVG did not load as an image'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.svg)}`;
  });
}
