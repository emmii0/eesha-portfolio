// Text that flows around shapes ("obstacles"), one line at a time, using Pretext.
// Pretext measures the text once (prepare), then can lay out each line with a different width,
// which is what we need: a line next to the dragon is shorter, or split in two around it.
import { prepareWithSegments, layoutNextLineRange, materializeLineRange } from '@chenglou/pretext';

// A block is one heading or paragraph: { text, font, lineHeight, color, before, after }.
// Measuring is the slow part, so do it once per resize, not every frame.
export function prepareBlocks(blocks) {
  return blocks.map((b) => ({ ...b, prepared: prepareWithSegments(b.text, b.font) }));
}

// The free gaps [left, right] in the row from y0 to y1, between the column edges cx and cr,
// after cutting out every obstacle. Obstacles are circles { x, y, r } or boxes { x0, y0, x1, y1 }.
// Gaps narrower than minSpan are dropped: a word or two squeezed in a tiny gap is hard to read.
export function freeSpans(y0, y1, obstacles, cx, cr, minSpan) {
  const blocked = [];
  for (const o of obstacles) {
    if (o.r != null) {
      // Closest distance from the circle's centre to this row, then the circle's half-width there.
      const dy = y0 > o.y ? y0 - o.y : y1 < o.y ? o.y - y1 : 0;
      if (dy < o.r) {
        const half = Math.sqrt(o.r * o.r - dy * dy);
        blocked.push([o.x - half, o.x + half]);
      }
    } else if (y1 > o.y0 && y0 < o.y1) {
      blocked.push([o.x0, o.x1]);
    }
  }
  blocked.sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let cur = cx;
  for (const [a, b] of blocked) {
    if (b <= cur) continue;
    if (a > cur) gaps.push([cur, Math.min(a, cr)]);
    cur = Math.max(cur, b);
    if (cur >= cr) break;
  }
  if (cur < cr) gaps.push([cur, cr]);
  return gaps.filter(([a, b]) => b - a >= minSpan);
}

// Lay out all blocks in the column col = { x, w }, starting at y = top.
// Returns the lines to draw ({ x, y, text, font, color, lineHeight }) and where the text ends.
export function layoutFlow(blocks, col, top, obstacles) {
  const cx = col.x, cr = col.x + col.w;
  const minSpan = Math.min(90, col.w * 0.25);
  const lines = [];
  let y = top;

  for (const b of blocks) {
    y += b.before;
    let cursor = { segmentIndex: 0, graphemeIndex: 0 };
    let done = false;
    for (let guard = 0; !done && guard < 2000; guard++) {
      let placed = false;
      for (const [a, z] of freeSpans(y, y + b.lineHeight, obstacles, cx, cr, minSpan)) {
        const width = z - a;
        const range = layoutNextLineRange(b.prepared, width, cursor);
        if (!range) { done = true; break; } // paragraph finished
        // Rule: never split a word to fit a gap. If the next word doesn't fit, skip this gap.
        // (Only in gaps narrower than the column, so a word longer than the whole column can't loop forever.)
        const splitsWord = range.end.graphemeIndex > 0 || range.width > width + 0.5;
        if (splitsWord && width < col.w) continue;
        lines.push({ x: a, y, text: materializeLineRange(b.prepared, range).text, font: b.font, color: b.color, lineHeight: b.lineHeight });
        cursor = range.end;
        placed = true;
      }
      if (placed || !done) y += b.lineHeight; // a fully blocked row still moves down
    }
    y += b.after;
  }
  return { lines, bottom: y };
}
