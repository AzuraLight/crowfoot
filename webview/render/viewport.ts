import { zoomAt, type View } from '../diagram/view.ts';

/** Wheel step: one notch zooms by this factor. */
const WHEEL_FACTOR = 1.1;

/**
 * Pan by dragging the background and zoom with the wheel around the cursor.
 * `root` is the group holding the whole drawing; its transform shows the view.
 */
export class Viewport {
  view: View = { k: 1, x: 0, y: 0 };

  constructor(
    private readonly svg: SVGSVGElement,
    private readonly root: SVGGElement,
  ) {
    svg.addEventListener('pointerdown', (e) => this.pan(e));
    svg.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }

  set(view: View) {
    this.view = view;
    this.root.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);
  }

  private pan(e: PointerEvent) {
    if (e.button !== 0) return;
    const start = { px: e.clientX, py: e.clientY, ...this.view };
    this.svg.classList.add('panning');
    this.svg.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) =>
      this.set({ k: start.k, x: start.x + ev.clientX - start.px, y: start.y + ev.clientY - start.py });
    const up = () => {
      this.svg.classList.remove('panning');
      this.svg.removeEventListener('pointermove', move);
      this.svg.removeEventListener('pointerup', up);
    };
    this.svg.addEventListener('pointermove', move);
    this.svg.addEventListener('pointerup', up);
  }

  private wheel(e: WheelEvent) {
    e.preventDefault();
    const rect = this.svg.getBoundingClientRect();
    const factor = e.deltaY < 0 ? WHEEL_FACTOR : 1 / WHEEL_FACTOR;
    this.set(zoomAt(this.view, e.clientX - rect.left, e.clientY - rect.top, factor));
  }
}
