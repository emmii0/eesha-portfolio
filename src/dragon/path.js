// A smooth path through a list of waypoints, so we can ask:
// "where is the point that is d pixels along the path?"
// The dragon's head moves along it, and every body segment sits a fixed distance behind,
// so the whole body follows exactly where the head has been.

// Catmull-Rom spline: a curve that passes through every waypoint, sampled every ~4px.
export function buildPath(pts) {
  const xs = [], ys = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
    for (let s = 0; s < steps; s++) {
      const u = s / steps, u2 = u * u, u3 = u2 * u;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      xs.push(f(p0[0], p1[0], p2[0], p3[0]));
      ys.push(f(p0[1], p1[1], p2[1], p3[1]));
    }
  }
  const last = pts[pts.length - 1];
  xs.push(last[0]);
  ys.push(last[1]);

  // cum[i] = distance along the path to sample i
  const cum = [0];
  for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));

  // Direction at the start, so points "before the start" continue in a straight line (off-screen).
  const ux = xs[1] - xs[0], uy = ys[1] - ys[0], um = Math.hypot(ux, uy) || 1;
  return { xs, ys, cum, n: xs.length, L: cum[cum.length - 1], ux: ux / um, uy: uy / um };
}

// The point d pixels along the path (binary search in cum, then blend between two samples).
export function pointAt(p, d) {
  if (d <= 0) return [p.xs[0] + p.ux * d, p.ys[0] + p.uy * d];
  if (d >= p.L) return [p.xs[p.n - 1], p.ys[p.n - 1]];
  let lo = 0, hi = p.n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p.cum[m] <= d) lo = m;
    else hi = m;
  }
  const f = (d - p.cum[lo]) / (p.cum[hi] - p.cum[lo] || 1);
  return [p.xs[lo] + (p.xs[hi] - p.xs[lo]) * f, p.ys[lo] + (p.ys[hi] - p.ys[lo]) * f];
}
