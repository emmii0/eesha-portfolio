// Smooth closed routes for the labelled koi, so neither the fish nor its label ever covers your name.
// Wide screens: one big loop around the text. Narrow ones: two small loops, above and below it
// (or left and right, when a phone is held sideways).
import { buildPath, pointAt } from '../dragon/path.js';
import { TAU, clamp, rand } from './util.js';

export const LABEL_H = 30;
// How far above the middle of the fish the top of its label sits.
export const labelLift = (k) => k.len * 0.28 + 40;

const EDGE = 8; // smallest gap to the screen edges and the text
const mod = (a, n) => ((a % n) + n) % n;

// A rounded rectangle as a closed path, clockwise (or the other way round).
function loop(x0, y0, x1, y1, r, reverse) {
  const pts = [];
  const corners = [[x1 - r, y0 + r, -0.25], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 0.25], [x0 + r, y0 + r, 0.5]];
  for (const [cx, cy, from] of corners) {
    for (let j = 0; j <= 8; j++) {
      const a = (from + j / 32) * TAU;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  pts.push(pts[0]);
  if (reverse) pts.reverse();
  // Evenly spaced points (also along the straight sides), or the curve would overshoot at the corners.
  const step = (r * TAU) / 32, even = [pts[0]];
  for (const [x, y] of pts.slice(1)) {
    const [px, py] = even[even.length - 1], d = Math.hypot(x - px, y - py);
    if (d < step / 2) continue; // two corners that touch repeat a point
    const n = Math.round(d / step) || 1;
    for (let q = 1; q <= n; q++) even.push([px + ((x - px) * q) / n, py + ((y - py) * q) / n]);
  }
  return buildPath(even);
}

// Plans the routes and gives every labelled fish its place on one. Called on every resize.
// T = the text's rectangle { left, top, right, bottom }, floor = where the bottom menu starts.
export function planRoutes(fish, w, floor, T) {
  if (!fish.length) return;
  const len = Math.max(...fish.map((k) => k.len));
  const side = Math.max(len * 0.3, ...fish.map((k) => k.pillW / 2)) + EDGE; // room needed left and right of the fish
  const up = Math.max(...fish.map(labelLift)) + EDGE; // above it, for the label
  const down = len * 0.3 + EDGE; // and below it
  const mid = (a, b) => (a + b) / 2;

  // [lowest, highest] the middle of a fish may be in each strip around the text.
  const top = [up, T.top - down], bottom = [T.bottom + up, floor - down];
  const left = [side, T.left - side], right = [T.right + side, w - side];
  const spare = Math.min(...[top, bottom, left, right].map(([a, b]) => b - a));

  let routes;
  if (spare >= 0) {
    routes = [{ path: loop(mid(...left), mid(...top), mid(...right), mid(...bottom), len * 0.75, false), drift: Math.min(spare / 2, len * 0.2) }];
  } else {
    const pairs = [
      [[side, top[0], w - side, top[1]], [side, bottom[0], w - side, bottom[1]]],
      [[left[0], up, left[1], floor - down], [right[0], up, right[1], floor - down]],
    ];
    const radius = ([x0, y0, x1, y1]) => Math.min(x1 - x0, y1 - y0) / 2;
    const size = (pair) => Math.min(...pair.map(radius));
    const best = size(pairs[0]) >= size(pairs[1]) ? pairs[0] : pairs[1];
    // shortcut: on tiny screens (about 320px wide) no strip fits a turning fish, so its loop is
    // widened and may touch the text; hide or shrink the text there if that ever matters.
    routes = best.map((box, i) => {
      const [x0, y0, x1, y1] = box;
      const cy = clamp(mid(y0, y1), Math.min(up, floor / 2), Math.max(floor - down, floor / 2)), hy = Math.max((y1 - y0) / 2, len * 0.42);
      const cx = mid(x0, x1), hx = Math.max((x1 - x0) / 2, len * 0.42);
      return { path: loop(cx - hx, cy - hy, cx + hx, cy + hy, Math.min(hx, hy, len), i === 1), drift: 0 };
    });
  }

  fish.forEach((k, i) => {
    const route = routes[i % routes.length];
    const place = Math.floor(i / routes.length), count = Math.ceil((fish.length - (i % routes.length)) / routes.length);
    // Keep its place along the loop when the window changes size; at first, space them out evenly.
    k.along ??= place / count + (k.goesTo.length % 7) / 40;
    k.driftPh ??= rand(0, TAU);
    k.route = route;
    k.gap = route.path.L / count; // the ideal distance to the fish in front
    (route.fish ??= []).push(k);
    // Lay the body out along the loop.
    let d = 0;
    k.pts.forEach((p, j) => {
      [p.x, p.y] = placeOn(k, k.along * route.path.L - d);
      d += j < k.pts.length - 11 ? k.sp : k.tsp;
    });
    [k.x, k.y] = [k.pts[0].x, k.pts[0].y];
  });
}

// The point d pixels along the fish's loop, with a slow drift from side to side so it isn't on rails.
function placeOn(k, d) {
  const { path, drift } = k.route, L = path.L, at = mod(d, L);
  const [x, y] = pointAt(path, at);
  if (!drift) return [x, y];
  const a = pointAt(path, mod(at - 3, L)), b = pointAt(path, mod(at + 3, L));
  const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // Whole waves per lap, so the end of the loop meets its start.
  const off = drift * Math.sin((at / L) * TAU * 3 + k.driftPh);
  return [x - ((b[1] - a[1]) / m) * off, y + ((b[0] - a[0]) / m) * off];
}

// Moves a fish along its loop. It eases off when it gets close to the one in front, so labels never pile up.
export function swimRoute(k, dt) {
  const L = k.route.path.L;
  const ahead = Math.min(L, ...k.route.fish.filter((o) => o !== k).map((o) => mod(o.along - k.along, 1) * L));
  const close = Math.min(k.len * 1.7, k.gap * 0.6);
  const pace = k.route.fish.length > 1 ? clamp((ahead - close) / (k.gap - close), 0, 1.3) : 1;
  const want = k.base * pace * (k.hover || k.pillHover ? 0.15 : 1);
  k.v += (want - k.v) * Math.min(1, dt * 1.5);
  k.along = mod(k.along + (k.v * dt) / L, 1);
  const [x, y] = placeOn(k, k.along * L);
  if (Math.hypot(x - k.x, y - k.y) > 0.01) k.a = Math.atan2(y - k.y, x - k.x);
  k.x = x;
  k.y = y;
}
