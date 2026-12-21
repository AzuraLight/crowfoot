import { zoomAt, type View } from '../diagram/view.ts';
import { pastSlop } from './drag.ts';

/** Wheel step: one notch zooms by this factor. */
const WHEEL_FACTOR = 1.1;
/** How long the `animated` class stays on: the 0.34s transition in style.css, plus a little. */
const ANIMATE_MS = 360;

/**
 * Pan by dragging the background and zoom with the wheel around the cursor.
 * `root` is the group holding the whole drawing; its transform shows the view.
 */
export class Viewport {
  view: View = { k: 1, x: 0, y: 0 };
  /** Timer that takes the `animated` class off once a glide is over. */
  private settle?: ReturnType<typeof setTimeout>;

  /**
   * @param onClick runs when the background is pressed and released without
   *   moving, as {@link pastSlop} decides.
   */
  constructor(
    private readonly svg: SVGSVGElement,
    private readonly root: SVGGElement,
    private readonly onClick: () => void,
  ) {
    svg.addEventListener('pointerdown', (e) => this.pan(e));
    svg.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }

  /**
   * Shows `view`. With `animate` the drawing glides there (the `animated` class
   * carries the CSS transition) instead of jumping; panning and zooming do not animate.
   */
  set(view: View, animate = false) {
    this.view = view;
    if (animate) {
      this.root.classList.add('animated');
      clearTimeout(this.settle);
      this.settle = setTimeout(() => this.root.classList.remove('animated'), ANIMATE_MS);
    }
    this.root.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);
  }

  private pan(e: PointerEvent) {
    if (e.button !== 0) return;
    const start = { px: e.clientX, py: e.clientY, ...this.view };
    let moved = false;
    this.svg.classList.add('panning');
    this.svg.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (pastSlop(e, ev)) moved = true;
      this.set({ k: start.k, x: start.x + ev.clientX - start.px, y: start.y + ev.clientY - start.py });
    };
    const up = () => {
      this.svg.classList.remove('panning');
      this.svg.removeEventListener('pointermove', move);
      this.svg.removeEventListener('pointerup', up);
      if (!moved) this.onClick();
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
