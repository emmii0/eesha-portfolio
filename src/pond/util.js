// Small maths helpers shared by the pond code.
export const TAU = Math.PI * 2; // a full circle in radians
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// Smallest signed difference between two angles (so turning never goes "the long way round").
export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

// Random numbers that repeat for the same seed, so a lily pad keeps its look after a resize.
export function seeded(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

// An off-screen canvas that stays sharp on high-resolution screens. w and h are in CSS pixels.
export function makeLayer(w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  return { cv, c, w, h };
}
