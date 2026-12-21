import type { Box } from '../diagram/layout.ts';
import type { Viewport } from './viewport.ts';

/**
 * Lets the table group `g` be dragged: the pointer's movement, divided by the
 * current zoom, moves `box`. `onStart` runs when the drag begins and `onMove`
 * after every step. The press does not reach the canvas, so dragging a table does not pan.
 */
export function makeDraggable(
  g: SVGGElement,
  box: Box,
  viewport: Viewport,
  onStart: () => void,
  onMove: () => void,
) {
  g.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onStart();
    const start = { px: e.clientX, py: e.clientY, x: box.x, y: box.y };
    g.classList.add('dragging');
    g.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      box.x = start.x + (ev.clientX - start.px) / viewport.view.k;
      box.y = start.y + (ev.clientY - start.py) / viewport.view.k;
      onMove();
    };
    const up = () => {
      g.classList.remove('dragging');
      g.removeEventListener('pointermove', move);
      g.removeEventListener('pointerup', up);
    };
    g.addEventListener('pointermove', move);
    g.addEventListener('pointerup', up);
  });
}
