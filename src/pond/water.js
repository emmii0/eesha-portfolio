// The water: pond floor, moving light, light specks, moon reflection and ripples.
import { TAU, rand, makeLayer } from './util.js';

// The pond floor is drawn once per resize into a small canvas, then stretched to full size.
// Stretching a small picture blurs it for free, which gives the soft, deep-water look.
export function makeFloor(w, h) {
  const s = 0.4;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * s);
  cv.height = Math.ceil(h * s);
  const c = cv.getContext('2d');
  c.scale(s, s);
  const m = Math.min(w, h);

  const g = c.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.8);
  g.addColorStop(0, '#1c4a44');
  g.addColorStop(0.55, '#113431');
  g.addColorStop(1, '#061717');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  // Dark stones and pale sand patches so the floor isn't flat.
  c.filter = 'blur(12px)';
  for (let i = 0; i < 180; i++) {
    const dark = Math.random() < 0.6;
    c.fillStyle = dark ? `rgba(2,16,16,${rand(0.08, 0.22)})` : `rgba(80,140,125,${rand(0.04, 0.09)})`;
    c.beginPath();
    c.ellipse(rand(0, w), rand(0, h), m * rand(0.02, 0.08), m * rand(0.015, 0.05), rand(0, TAU), 0, TAU);
    c.fill();
  }
  c.filter = 'none';

  // Darker edges (vignette) pull the eye to the middle.
  const v = c.createRadialGradient(w * 0.5, h * 0.45, m * 0.3, w * 0.5, h * 0.45, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,8,8,.55)');
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
  return cv;
}

// Big, slow patches of light drifting over the floor.
export function drawCaustics(c, w, h, t) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = w * (0.5 + 0.42 * Math.sin(t * 0.05 * (i + 1) + i * 1.7));
    const y = h * (0.5 + 0.38 * Math.cos(t * 0.04 * (i + 2) + i));
    const r = Math.min(w, h) * (0.28 + i * 0.04);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(90,170,150,.06)');
    g.addColorStop(1, 'rgba(90,170,150,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.restore();
}

// A soft white dot, drawn once and reused for every light speck.
export function makeDotSprite() {
  const { cv, c } = makeLayer(64, 64);
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return cv;
}

export function makeBokeh(w, h, count) {
  return Array.from({ length: count }, () => ({
    x: rand(0, w), y: rand(0, h), r: rand(2, 7),
    vx: rand(-3, 3), vy: rand(-2, 2), f: rand(0.3, 0.9), ph: rand(0, TAU),
  }));
}

// Light specks on the surface: drift slowly and twinkle.
export function drawBokeh(c, list, dot, w, h, t, dt) {
  for (const b of list) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -10) b.x = w + 10; else if (b.x > w + 10) b.x = -10;
    if (b.y < -10) b.y = h + 10; else if (b.y > h + 10) b.y = -10;
    c.globalAlpha = 0.05 + 0.1 * (0.5 + 0.5 * Math.sin(t * b.f + b.ph));
    c.drawImage(dot, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  c.globalAlpha = 1;
}

// A crescent moon with a soft glow, drawn once per resize.
export function makeMoonSprite(r) {
  const S = r * 4;
  const { cv, c } = makeLayer(S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(220,235,228,.16)');
  g.addColorStop(1, 'rgba(220,235,228,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  const m = makeLayer(S, S);
  m.c.fillStyle = '#eef1e8';
  m.c.beginPath();
  m.c.arc(S / 2, S / 2, r, 0, TAU);
  m.c.fill();
  m.c.globalCompositeOperation = 'destination-out'; // cut a second circle out to make a crescent
  m.c.beginPath();
  m.c.arc(S / 2 + r * 0.45, S / 2 - r * 0.25, r * 0.92, 0, TAU);
  m.c.fill();
  c.drawImage(m.cv, 0, 0, S, S);
  return { cv, size: S };
}

// Draw the moon in thin horizontal strips, each nudged sideways by a wave, so it wobbles like a reflection.
export function drawMoon(c, moon, x, y, t) {
  const S = moon.size, k = moon.cv.width / S, step = 3;
  for (let yy = 0; yy < S; yy += step) {
    const dx = Math.sin(yy * 0.14 + t * 1.5) * 1.8 * (yy / S + 0.3);
    c.drawImage(moon.cv, 0, yy * k, moon.cv.width, step * k, x - S / 2 + dx, y - S / 2 + yy, S, step);
  }
}

// Ripples: a bright ring with a darker ring just inside it, growing fast then slowing, and fading.
export function drawRipples(c, list, t) {
  c.lineWidth = 1.5;
  for (const r of list) {
    const a = (t - r.t0) / r.life;
    if (a < 0) continue; // not started yet (used for staggered rings)
    const rad = 2 + r.max * (1 - (1 - a) * (1 - a));
    const fade = 1 - a;
    const ring = (radius, colour) => {
      c.strokeStyle = colour;
      c.beginPath();
      c.arc(r.x, r.y, radius, 0, TAU);
      c.stroke();
    };
    ring(rad, `rgba(225,242,235,${0.45 * fade})`);
    ring(rad * 0.9, `rgba(0,18,18,${0.3 * fade})`);
    ring(rad * 0.6, `rgba(225,242,235,${0.22 * fade})`);
  }
}
