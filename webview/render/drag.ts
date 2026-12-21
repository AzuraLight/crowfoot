import type { Box } from '../diagram/layout.ts';
import type { Viewport } from './viewport.ts';

/** Pointer travel (|dx| + |dy|, screen pixels) up to which a press still counts as a click. */
const CLICK_SLOP = 3;

/** Whether the pointer has gone more than {@link CLICK_SLOP} from where it was pressed. */
export function pastSlop(down: PointerEvent, now: PointerEvent): boolean {
  return Math.abs(now.clientX - down.clientX) + Math.abs(now.clientY - down.clientY) > CLICK_SLOP;
}

/**
 * Lets the table group `g` be dragged: the pointer's movement, divided by the
 * current zoom, moves `box`. `onStart` runs when the drag begins and `onMove`
 * after every step; on release `onDrop` runs, or `onClick` when the pointer moved
 * no more than {@link CLICK_SLOP}. The press does not reach the canvas, so dragging a table does not pan.
 */
export function makeDraggable(
  g: SVGGElement,
  box: Box,
  viewport: Viewport,
  onStart: () => void,
  onMove: () => void,
  onDrop: () => void,
  onClick: () => void,
) {
  g.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onStart();
    const start = { px: e.clientX, py: e.clientY, x: box.x, y: box.y };
    let moved = false;
    g.classList.add('dragging');
    g.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (pastSlop(e, ev)) moved = true;
      box.x = start.x + (ev.clientX - start.px) / viewport.view.k;
      box.y = start.y + (ev.clientY - start.py) / viewport.view.k;
      onMove();
    };
    const up = () => {
      g.classList.remove('dragging');
      g.removeEventListener('pointermove', move);
      g.removeEventListener('pointerup', up);
      if (moved) onDrop();
      else onClick();
    };
    g.addEventListener('pointermove', move);
    g.addEventListener('pointerup', up);
  });
}
