/**
 * Makes room for a table the user is dragging by pushing other tables away.
 * @module
 */

import type { Box } from './layout.ts';
import { MARGIN } from './route.ts';

/** Space kept between tables: room for a line to pass between their margins. */
const GAP = MARGIN * 2;

/**
 * Moves every table in `others` that comes within {@link GAP} of `moved` just
 * far enough out of its way, along the axis that needs the shorter move and away
 * from `moved`'s centre. A pushed table then pushes the tables it reaches the same
 * way. `moved` never moves, and each other table moves at most once.
 * Mutates the boxes in `others`.
 */
export function clearAround(moved: Box, others: Box[]): void {
  const pushers = [moved];
  const free = new Set(others.filter((b) => b !== moved));
  for (let i = 0; i < pushers.length; i++) {
    const p = pushers[i];
    for (const b of free) {
      const dx = Math.min(p.x + p.w, b.x + b.w) - Math.max(p.x, b.x) + GAP;
      const dy = Math.min(p.y + p.h, b.y + b.h) - Math.max(p.y, b.y) + GAP;
      if (dx <= 0 || dy <= 0) continue;
      if (dx < dy) b.x += b.x + b.w / 2 < p.x + p.w / 2 ? -dx : dx;
      else b.y += b.y + b.h / 2 < p.y + p.h / 2 ? -dy : dy;
      free.delete(b);
      pushers.push(b);
    }
  }
}
