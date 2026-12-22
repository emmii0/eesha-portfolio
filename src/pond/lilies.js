// Lily pads, lotus flowers and floating petals.
import { TAU, clamp, rand, seeded, makeLayer } from './util.js';

// Where pads float, as fractions of the screen [x, y].
// Link pads (GitHub, LinkedIn...) use LINK_SPOTS in order; DECOR pads are just decoration.
export const LINK_SPOTS = [[0.14, 0.28], [0.86, 0.3], [0.84, 0.76], [0.2, 0.8]];
export const DECOR = [
  { rel: [0.05, 0.55], scale: 0.75, flower: false },
  { rel: [0.5, 0.08], scale: 0.55, flower: false },
  { rel: [0.95, 0.52], scale: 0.7, flower: true },
  { rel: [0.6, 0.88], scale: 0.8, flower: true },
  { rel: [0.33, 0.1], scale: 0.5, flower: false },
  { rel: [0.7, 0.62], scale: 0.55, flower: false },
];

// Work out each pad's position and size, keeping pads off the title and above the bottom menu.
export function placePads(pads, w, h, R, title, bottom) {
  const gap = 18;
  for (const p of pads) {
    p.r = R * (p.scale || 1);
    const label = p.link ? 40 : 0; // room for the link's label under the pad
    const side = p.link ? 60 : p.r * 0.6; // half a label's width, so it isn't cut off on narrow phones
    p.x = clamp(p.rel[0] * w, side, w - side);
    p.y = p.rel[1] * h;
    const overlapsTitle = p.x + p.r > title.left - gap && p.x - p.r < title.right + gap && p.y + p.r + label > title.top - gap && p.y - p.r < title.bottom + gap;
    if (overlapsTitle) {
      p.y = p.y < (title.top + title.bottom) / 2 ? title.top - p.r - label - gap : title.bottom + p.r + gap;
    }
    p.y = clamp(p.y, p.r * 0.6, h - bottom - p.r - (label || 8));
  }
}

// One petal shape pointing along +x, pale at the base and pink at the tip.
function petal(c, len, wid, ang, base, tip) {
  c.save();
  c.rotate(ang);
  const g = c.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, base);
  g.addColorStop(1, tip);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.3, -wid, len * 0.8, -wid * 0.7, len, 0);
  c.bezierCurveTo(len * 0.8, wid * 0.7, len * 0.3, wid, 0, 0);
  c.fill();
  c.strokeStyle = 'rgba(190,70,110,.18)'; // faint centre vein
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(len * 0.15, 0);
  c.lineTo(len * 0.85, 0);
  c.stroke();
  c.restore();
}

// A lily pad of radius r. The seed decides its notch, veins and water drops.
export function makePadSprite(r, seed) {
  const rnd = seeded(seed);
  const size = Math.ceil(r * 2.6);
  const { cv, c } = makeLayer(size, size);
  c.translate(size / 2, size / 2);
  const notch = rnd() * TAU, gap = 0.16 + rnd() * 0.06;
  const shape = (rad) => {
    c.beginPath();
    c.moveTo(Math.cos(notch) * rad * 0.08, Math.sin(notch) * rad * 0.08);
    c.arc(0, 0, rad, notch + gap, notch - gap + TAU);
    c.closePath();
  };

  // Soft shadow on the water below the pad.
  c.save();
  c.filter = 'blur(5px)';
  c.translate(r * 0.08, r * 0.14);
  shape(r);
  c.fillStyle = 'rgba(0,12,10,.55)';
  c.fill();
  c.restore();

  // The leaf: lit from the top-left.
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r * 1.05);
  g.addColorStop(0, '#7aa65a');
  g.addColorStop(0.5, '#4a7d3c');
  g.addColorStop(1, '#244f2a');
  shape(r);
  c.fillStyle = g;
  c.fill();

  c.save();
  shape(r);
  c.clip();
  // Blotches so the leaf isn't a flat colour.
  c.filter = 'blur(3px)';
  for (let i = 0; i < 14; i++) {
    c.fillStyle = rnd() < 0.5 ? 'rgba(30,70,30,.18)' : 'rgba(170,200,110,.12)';
    const a = rnd() * TAU, d = rnd() * r;
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * (0.1 + rnd() * 0.2), r * (0.08 + rnd() * 0.15), rnd() * TAU, 0, TAU);
    c.fill();
  }
  c.filter = 'none';
  // Veins from the centre.
  c.strokeStyle = 'rgba(215,240,190,.22)';
  c.lineWidth = Math.max(0.8, r * 0.012);
  for (let i = 0; i < 13; i++) {
    const b = notch + gap + ((i + 0.5) * (TAU - 2 * gap)) / 13, bend = (rnd() - 0.5) * 0.15;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(b + bend) * r * 0.5, Math.sin(b + bend) * r * 0.5, Math.cos(b) * r * 0.95, Math.sin(b) * r * 0.95);
    c.stroke();
  }
  // Darker rim, as if the edge curls up slightly.
  const e = c.createRadialGradient(0, 0, r * 0.7, 0, 0, r);
  e.addColorStop(0, 'rgba(0,0,0,0)');
  e.addColorStop(1, 'rgba(10,30,10,.35)');
  c.fillStyle = e;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
  shape(r * 0.985);
  c.strokeStyle = 'rgba(190,225,150,.35)';
  c.lineWidth = 1.2;
  c.stroke();

  // Water drops: a clear bead with a dark lower edge and a bright highlight.
  const drops = 2 + Math.floor(rnd() * 4);
  for (let i = 0; i < drops; i++) {
    const a = notch + gap + 0.3 + rnd() * (TAU - 2 * gap - 0.6), d = r * (0.25 + rnd() * 0.5);
    const x = Math.cos(a) * d, y = Math.sin(a) * d, dr = r * (0.035 + rnd() * 0.035);
    const dg = c.createRadialGradient(x - dr * 0.3, y - dr * 0.3, 0, x, y, dr);
    dg.addColorStop(0, 'rgba(255,255,255,.35)');
    dg.addColorStop(1, 'rgba(160,210,150,.1)');
    c.fillStyle = dg;
    c.beginPath();
    c.arc(x, y, dr, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(10,40,10,.4)';
    c.lineWidth = dr * 0.25;
    c.beginPath();
    c.arc(x, y, dr, 0.1 * Math.PI, 0.9 * Math.PI);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)';
    c.beginPath();
    c.arc(x - dr * 0.35, y - dr * 0.35, dr * 0.25, 0, TAU);
    c.fill();
  }
  return { cv, size };
}

// A lotus seen from above: four rings of petals, then a golden centre.
export function makeLotusSprite(s, seed) {
  const rnd = seeded(seed + 7);
  const size = Math.ceil(s * 2.6);
  const { cv, c } = makeLayer(size, size);
  c.translate(size / 2, size / 2);
  c.save();
  c.filter = 'blur(6px)';
  c.fillStyle = 'rgba(0,10,10,.4)';
  c.beginPath();
  c.arc(s * 0.08, s * 0.14, s * 0.8, 0, TAU);
  c.fill();
  c.restore();

  const layers = [
    { n: 9, len: s, wid: s * 0.36, base: '#f9dbe4', tip: '#e5739a', off: 0 },
    { n: 8, len: s * 0.82, wid: s * 0.33, base: '#fde9ef', tip: '#ec8fb0', off: Math.PI / 8 },
    { n: 7, len: s * 0.6, wid: s * 0.28, base: '#fff3f6', tip: '#f3a9c3', off: 0.3 },
    { n: 5, len: s * 0.38, wid: s * 0.22, base: '#fffafa', tip: '#f7c3d4', off: 0.9 },
  ];
  c.shadowColor = 'rgba(120,30,60,.25)';
  c.shadowBlur = s * 0.06;
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      petal(c, L.len * (0.92 + rnd() * 0.12), L.wid, L.off + (i * TAU) / L.n + (rnd() - 0.5) * 0.15, L.base, L.tip);
    }
  }
  c.shadowBlur = 0;
  // Stamens around a seed pod.
  c.strokeStyle = '#f6d860';
  c.lineWidth = Math.max(1, s * 0.02);
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18;
    c.beginPath();
    c.moveTo(Math.cos(a) * s * 0.15, Math.sin(a) * s * 0.15);
    c.lineTo(Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24);
    c.stroke();
  }
  c.fillStyle = '#e9d35a';
  c.beginPath();
  c.arc(0, 0, s * 0.16, 0, TAU);
  c.fill();
  c.fillStyle = '#c9cf5e';
  c.beginPath();
  c.arc(0, 0, s * 0.11, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(110,120,40,.6)';
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    c.beginPath();
    c.arc(Math.cos(a) * s * 0.06, Math.sin(a) * s * 0.06, s * 0.018, 0, TAU);
    c.fill();
  }
  return { cv, size };
}

// A single loose petal.
export function makePetalSprite() {
  const size = 22;
  const { cv, c } = makeLayer(size, size);
  c.translate(size / 2 - 7, size / 2);
  c.shadowColor = 'rgba(0,10,10,.45)';
  c.shadowBlur = 3;
  c.shadowOffsetY = 2;
  petal(c, 14, 5, 0, '#fde6ee', '#f2a6bf');
  return { cv, size };
}

// Petals drift down from above, land on the water, float for a while, then fade.
// air: 1 = high above the pond, 0 = on the water. (x, y) is the spot on the water below it.
export function makePetal(w, h, floating) {
  return {
    x: rand(0, w), y: rand(0.05, 0.95) * h, a: rand(0, TAU), va: rand(-0.5, 0.5),
    vx: rand(3, 9), vy: rand(-2, 2), s: rand(0.7, 1.2), ph: rand(0, TAU),
    air: floating ? 0 : 1, fall: rand(6, 9), age: floating ? rand(0, 12) : 0, life: rand(14, 20),
  };
}

// Moves one petal. Returns true at the moment it touches the water.
export function updatePetal(p, dt, t) {
  p.a += p.va * dt;
  if (p.air > 0) {
    p.air = Math.max(0, p.air - dt / p.fall);
    return p.air === 0;
  }
  p.age += dt;
  p.x += (p.vx + Math.sin(t * 0.3 + p.ph) * 3) * dt;
  p.y += p.vy * dt;
  return false;
}

export function drawPetal(c, sp, p, t) {
  const { air } = p;
  c.save();
  if (air > 0) {
    // Its shadow on the water, meeting the petal as it lands.
    c.globalAlpha = 0.16 * (1 - air);
    c.fillStyle = '#000c0a';
    c.beginPath();
    c.ellipse(p.x + 30 * air, p.y + 40 * air, 6 * p.s, 3 * p.s, p.a, 0, TAU);
    c.fill();
  }
  c.globalAlpha = air > 0 ? Math.min(1, (1 - air) * 5) : clamp((p.life - p.age) / 3, 0, 1);
  // In the air it is nearer to us (bigger), sways from side to side and tumbles.
  const sway = Math.sin(t * 1.1 + p.ph) * 26 * Math.min(1, air * 3);
  c.translate(p.x - air * 90 + sway, p.y - air * 230);
  c.rotate(p.a + sway * 0.02);
  const sc = p.s * (1 + air * 0.8), tumble = 1 - Math.min(1, air * 4) * (0.5 - 0.5 * Math.cos(t * 1.7 + p.ph)) * 0.75;
  c.scale(sc, sc * tumble);
  c.drawImage(sp.cv, -sp.size / 2, -sp.size / 2, sp.size, sp.size);
  c.restore();
}

// Draw a sprite centred at (x, y), rotated by a radians and scaled by sc.
export function drawSprite(c, sp, x, y, a, sc = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(sc, sc);
  c.drawImage(sp.cv, -sp.size / 2, -sp.size / 2, sp.size, sp.size);
  c.restore();
}
