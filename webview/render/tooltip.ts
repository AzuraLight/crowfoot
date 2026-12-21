/**
 * Hover box that follows the pointer; one `#tooltip` element serves the whole page.
 * @module
 */

/** Gap between the pointer and the box. */
const OFFSET = 14;
const tip = document.getElementById('tooltip') as HTMLDivElement;

/** Puts the box below-right of the pointer, or on the other side where it would leave the window. */
function move(e: PointerEvent) {
  if (tip.hidden) return;
  const r = tip.getBoundingClientRect();
  let x = e.clientX + OFFSET;
  let y = e.clientY + OFFSET;
  if (x + r.width > window.innerWidth) x = e.clientX - r.width - OFFSET;
  if (y + r.height > window.innerHeight) y = e.clientY - r.height - OFFSET;
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}

/** Shows `text` beside the pointer while it is over `target`. */
export function attachTip(target: Element, text: string) {
  target.addEventListener('pointerenter', (e) => {
    tip.textContent = text;
    tip.hidden = false;
    move(e as PointerEvent);
  });
  target.addEventListener('pointermove', (e) => move(e as PointerEvent));
  target.addEventListener('pointerleave', () => {
    tip.hidden = true;
  });
}
