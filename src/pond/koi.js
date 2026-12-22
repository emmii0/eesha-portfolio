// Koi: each fish is a chain of points (a "spine"). The head swims and every point
// follows the one in front of it at a fixed distance, so the body bends as it turns.
// The extra points after the body form the long, flowing tail.
import { TAU, clamp, rand, angDiff } from './util.js';

const BODY = 16; // points from nose to the base of the tail
const TAIL = 10; // extra points that make the tail
export const ALL = BODY + TAIL;

// Colours for each variety.
// spots: [where along the body 0..1, sideways -1..1, size, colour]
// fin: RGB numbers so we can fade the fins with different transparency.
const PATTERNS = {
  kohaku: { body: '#f7f0e7', fin: '250,242,235', spots: [[0.08, 0, 1.1, '#d9432b'], [0.35, 0.35, 1.25, '#e14b30'], [0.6, -0.25, 1, '#d9432b']] },
  tancho: { body: '#f5f0e9', fin: '250,246,240', spots: [[0.07, 0, 0.8, '#d42f22']] },
  yamabuki: { body: '#f1b23c', fin: '250,210,110', spots: [[0.25, 0, 1.2, '#f7cd67'], [0.55, 0.2, 1, '#f7cd67']] },
  showa: { body: '#211d1e', fin: '240,234,226', spots: [[0.12, 0.3, 1.1, '#d9432b'], [0.32, -0.4, 1.2, '#f2ece3'], [0.55, 0.3, 1.1, '#d9432b'], [0.72, -0.2, 0.8, '#f2ece3']] },
  ogon: { body: '#dcd8ce', fin: '236,234,226', spots: [[0.2, 0, 1.4, '#f1eee6'], [0.55, 0, 1.2, '#efece4']] },
};

// Body width along its length: round head, widest just behind it, slim near the tail.
function profile(u) {
  if (u < 0.12) return 0.55 + 0.45 * Math.sin((u / 0.12) * Math.PI / 2);
  return 1 - Math.pow((u - 0.12) / 0.88, 1.4) * 0.86;
}

export function makeKoi(cfg, w, h) {
  const k = {
    ...cfg,
    pat: PATTERNS[cfg.pattern] || PATTERNS.kohaku,
    x: rand(0.15, 0.85) * w, y: rand(0.2, 0.8) * h,
    a: cfg.goesTo ? 0 : rand(0, TAU), // heading (direction it faces); set in sizeKoi for labelled fish
    turn: 0, v: 0, ph: rand(0, TAU), seed: rand(0, 100),
    tx: 0, ty: 0, retarget: 0, // where it is swimming to, and when to pick a new spot
    hover: false, pillHover: false,
    pts: [], D: [], fx: [], fy: [], nx: [], ny: [], wid: [], hw: [],
  };
  // Each spot is made of 3 overlapping blobs so the patches look irregular, like real koi.
  k.blobs = k.pat.spots.flatMap(([u, off, r, col]) =>
    [0, 1, 2].map(() => ({ u: clamp(u + rand(-0.05, 0.05), 0, 0.85), off: off + rand(-0.3, 0.3), r: r * rand(0.55, 0.85), col })),
  );
  for (let i = 0; i < ALL; i++) {
    k.pts.push({ x: k.x, y: k.y }); // real positions are set in sizeKoi, once the size is known
    k.D.push({ x: k.x, y: k.y });
  }
  return k;
}

// Called on every resize: fish size depends on the screen size.
export function sizeKoi(k, w, h, speedScale) {
  k.len = clamp(Math.min(w, h) * 0.2, 70, 190) * (k.size || 1);
  k.sp = k.len / (BODY - 1);
  k.tsp = (k.len * 0.55) / TAIL;
  k.base = k.len * 0.32 * speedScale; // normal swimming speed, pixels per second
  for (let i = 0; i < BODY; i++) k.wid[i] = k.len * 0.1 * profile(i / (BODY - 1));
  // First time only: lay the spine out straight at the real spacing.
  // (If points start closer together than the spacing, the chain folds into a zig-zag.)
  if (!k.laidOut) {
    k.laidOut = true;
    // Labelled fish start facing the middle, with room behind them for the tail.
    if (k.goesTo) {
      const m = k.len * 1.6;
      k.x = clamp(k.x, Math.min(m, w / 2), Math.max(w - m, w / 2));
      k.y = clamp(k.y, Math.min(m, h / 2), Math.max(h - m, h / 2));
      k.a = rand(0, TAU);
    }
    let d = 0;
    for (let i = 0; i < ALL; i++) {
      k.pts[i].x = k.x - Math.cos(k.a) * d;
      k.pts[i].y = k.y - Math.sin(k.a) * d;
      d += i < BODY - 1 ? k.sp : k.tsp;
    }
  }
}

export function updateKoi(k, dt, w, h) {
  // Pick a new place to swim to every few seconds, or when it gets there.
  k.retarget -= dt;
  if (k.retarget <= 0 || Math.hypot(k.tx - k.x, k.ty - k.y) < k.len * 0.8) {
    k.tx = rand(0.08, 0.92) * w;
    k.ty = rand(0.1, 0.9) * h;
    k.retarget = rand(7, 14);
  }
  // Turn gently towards it. The turn rate itself eases, so the fish swims in smooth arcs.
  // Max turn depends on speed: the circle it swims in is never tighter than its body is long,
  // otherwise the spine folds up into a "U".
  const maxTurn = Math.max(0.15, k.v / (k.len * 0.9));
  let need = clamp(angDiff(Math.atan2(k.ty - k.y, k.tx - k.x), k.a), -1, 1);
  let ease = 1.2;
  // Labelled fish never leave the pond. Picture the circle it would swim if it turned hard left, and
  // the one for hard right: as long as one of them fits on screen, it can always turn back in time.
  // So when the better one starts to run out of room, take it. Decoration fish may wander off and return.
  if (k.goesTo) {
    const R = k.len * 0.95;
    const room = (side) => {
      const cx = k.x - Math.sin(k.a) * R * side, cy = k.y + Math.cos(k.a) * R * side;
      return Math.min(cx, w - cx, cy, h - cy) - R;
    };
    const plus = room(1), minus = room(-1);
    if (Math.max(plus, minus) < k.len * 0.3) {
      need = plus > minus ? 1 : -1;
      ease = 5;
    }
  }
  k.turn += (need * maxTurn - k.turn) * Math.min(1, dt * ease);
  k.a += k.turn * dt;

  // Speed: slow right down when hovered.
  const want = k.hover || k.pillHover ? k.base * 0.15 : k.base;
  k.v += (want - k.v) * Math.min(1, dt * 1.5);
  k.ph += dt * (1 + (6 * k.v) / k.len); // tail beats faster when swimming faster
  k.x += Math.cos(k.a) * k.v * dt;
  k.y += Math.sin(k.a) * k.v * dt;

  // Every point follows the one in front at a fixed distance.
  const P = k.pts;
  P[0].x = k.x;
  P[0].y = k.y;
  for (let i = 1; i < ALL; i++) {
    const seg = i < BODY ? k.sp : k.tsp;
    const dx = P[i].x - P[i - 1].x, dy = P[i].y - P[i - 1].y, d = Math.hypot(dx, dy) || 1;
    P[i].x = P[i - 1].x + (dx / d) * seg;
    P[i].y = P[i - 1].y + (dy / d) * seg;
  }

  poseKoi(k);
}

// Turns the spine (k.pts) into a swimming body. Also used by the dragon, when a koi becomes one.
export function poseKoi(k) {
  const P = k.pts;
  // Add the swimming wave: a side-to-side sway that travels from head to tail and grows towards the tail.
  const amp = k.len * 0.05 * (0.35 + 0.65 * Math.min(1, k.v / k.base));
  for (let i = 0; i < ALL; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(ALL - 1, i + 1)];
    let fx = a.x - b.x, fy = a.y - b.y;
    const m = Math.hypot(fx, fy) || 1;
    fx /= m; fy /= m;
    const off = amp * Math.sin(k.ph - i * 0.42) * Math.pow(i / (ALL - 1), 1.3);
    k.D[i].x = P[i].x - fy * off;
    k.D[i].y = P[i].y + fx * off;
  }
  // Direction (f = forward) and sideways (n = normal) at each point of the swaying spine.
  for (let i = 0; i < ALL; i++) {
    const a = k.D[Math.max(0, i - 1)], b = k.D[Math.min(ALL - 1, i + 1)];
    let fx = a.x - b.x, fy = a.y - b.y;
    const m = Math.hypot(fx, fy) || 1;
    k.fx[i] = fx /= m;
    k.fy[i] = fy /= m;
    k.nx[i] = -fy;
    k.ny[i] = fx;
  }
}

// Is the point (x, y) on this fish's body? Used for hover and click.
export function koiHit(k, x, y) {
  for (let i = 0; i < BODY; i += 2) {
    if (Math.hypot(x - k.D[i].x, y - k.D[i].y) < k.wid[i] + 14) return true;
  }
  return false;
}

// Draws a smooth curve through a list of [x, y] points.
function smooth(c, pts, move) {
  if (move) c.moveTo(pts[0][0], pts[0][1]);
  else c.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
}

// Outline of the body: left edge down, right edge back up, rounded nose.
function bodyPath(c, k) {
  const { D, nx, ny, wid } = k, left = [], right = [];
  for (let i = 0; i < BODY; i++) {
    left.push([D[i].x + nx[i] * wid[i], D[i].y + ny[i] * wid[i]]);
    right.push([D[i].x - nx[i] * wid[i], D[i].y - ny[i] * wid[i]]);
  }
  c.beginPath();
  smooth(c, left, true);
  smooth(c, right.reverse(), false);
  const w0 = wid[0] * 1.6, [rx, ry] = right[right.length - 1], [lx, ly] = left[0];
  c.bezierCurveTo(rx + k.fx[0] * w0, ry + k.fy[0] * w0, lx + k.fx[0] * w0, ly + k.fy[0] * w0, lx, ly);
  c.closePath();
}

// Outline of the tail: widens as it trails away, with a forked end.
function tailPath(c, k, t) {
  const { D, nx, ny, hw } = k, left = [], right = [], s = BODY - 1;
  for (let m = 0; m <= TAIL; m++) {
    const i = s + m; // tail starts at the last body point and ends at the very last point
    hw[m] = k.len * (0.018 + 0.2 * Math.sin(Math.min(1, (m / TAIL) * 1.15) * Math.PI / 2)) * (1 + 0.12 * Math.sin(t * 2.2 - m * 0.7 + k.seed));
    left.push([D[i].x + nx[i] * hw[m], D[i].y + ny[i] * hw[m]]);
    right.push([D[i].x - nx[i] * hw[m], D[i].y - ny[i] * hw[m]]);
  }
  const e = ALL - 1, notchX = D[e].x + k.fx[e] * k.len * 0.13, notchY = D[e].y + k.fy[e] * k.len * 0.13;
  c.beginPath();
  smooth(c, left, true);
  c.quadraticCurveTo(D[e].x, D[e].y, notchX, notchY);
  const tip = right[right.length - 1];
  c.quadraticCurveTo(D[e].x, D[e].y, tip[0], tip[1]);
  smooth(c, right.reverse(), false);
  c.closePath();
}

// One see-through fin, pointing backwards and outwards from point i on side s (+1 or -1).
function fin(c, k, i, s, len, wid, spread) {
  const x = k.D[i].x + k.nx[i] * s * k.wid[i] * 0.7;
  const y = k.D[i].y + k.ny[i] * s * k.wid[i] * 0.7;
  const back = Math.atan2(-k.fy[i], -k.fx[i]);
  const flap = Math.sin(k.ph * 0.55 + s * 1.3) * 0.22; // slow paddling
  c.save();
  c.translate(x, y);
  c.rotate(back - s * (spread + flap));
  c.scale(1, s);
  const g = c.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, `rgba(${k.pat.fin},.75)`);
  g.addColorStop(1, `rgba(${k.pat.fin},.1)`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, -wid * 0.2);
  c.bezierCurveTo(len * 0.3, -wid * 1.1, len * 0.85, -wid, len, -wid * 0.1);
  c.bezierCurveTo(len * 0.9, wid * 0.5, len * 0.4, wid * 0.5, 0, wid * 0.2);
  c.closePath();
  c.fill();
  // Fine rays inside the fin.
  c.strokeStyle = `rgba(${k.pat.fin},.3)`;
  c.lineWidth = 0.7;
  for (const r of [-0.7, -0.3, 0.1]) {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, wid * r * 1.3, len * 0.92, wid * r);
    c.stroke();
  }
  c.restore();
}

// Just the shape, for the shadow on the pond floor.
export function drawKoiShadow(c, k, t) {
  bodyPath(c, k);
  c.fill();
  tailPath(c, k, t);
  c.fill();
}

export function drawKoi(c, k, t) {
  const { D, nx, ny, wid, len, pat } = k;

  // 1. Fins and tail go underneath the body.
  fin(c, k, 3, 1, len * 0.28, len * 0.11, 0.9);
  fin(c, k, 3, -1, len * 0.28, len * 0.11, 0.9);
  fin(c, k, 8, 1, len * 0.16, len * 0.06, 0.7);
  fin(c, k, 8, -1, len * 0.16, len * 0.06, 0.7);

  tailPath(c, k, t);
  const e = ALL - 1;
  const tg = c.createLinearGradient(D[BODY - 1].x, D[BODY - 1].y, D[e].x, D[e].y);
  tg.addColorStop(0, `rgba(${pat.fin},.75)`);
  tg.addColorStop(1, `rgba(${pat.fin},.15)`);
  c.fillStyle = tg;
  c.fill();
  // Tail rays follow the flowing spine.
  c.strokeStyle = `rgba(${pat.fin},.22)`;
  c.lineWidth = 0.8;
  for (const r of [-0.75, -0.35, 0, 0.35, 0.75]) {
    c.beginPath();
    for (let m = 0; m < TAIL; m++) {
      const i = BODY - 1 + m, f = r * k.hw[m] * 0.95;
      if (m === 0) c.moveTo(D[i].x + nx[i] * f, D[i].y + ny[i] * f);
      else c.lineTo(D[i].x + nx[i] * f, D[i].y + ny[i] * f);
    }
    c.stroke();
  }

  // 2. Body base colour, then the coloured patches, clipped to the body shape.
  c.save();
  bodyPath(c, k);
  c.fillStyle = pat.body;
  c.fill();
  c.clip();
  for (const b of k.blobs) {
    const i = Math.floor(b.u * (BODY - 1));
    const x = D[i].x + nx[i] * b.off * wid[i], y = D[i].y + ny[i] * b.off * wid[i];
    const r = b.r * len * 0.11;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, b.col);
    g.addColorStop(0.7, b.col);
    g.addColorStop(1, b.col + '00'); // same colour, fully transparent: soft edge
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Darker edges make the body look round; a pale line down the back adds shine.
  c.lineWidth = len * 0.07;
  c.strokeStyle = 'rgba(5,25,25,.25)';
  bodyPath(c, k);
  c.stroke();
  c.lineCap = 'round';
  c.lineWidth = len * 0.045;
  c.strokeStyle = 'rgba(255,255,255,.16)';
  c.beginPath();
  c.moveTo(D[1].x, D[1].y);
  for (let i = 2; i < BODY - 3; i++) c.lineTo(D[i].x, D[i].y);
  c.stroke();
  c.restore();

  // 3. Thin see-through fin along the back.
  c.strokeStyle = `rgba(${pat.fin},.35)`;
  c.lineWidth = Math.max(1, len * 0.012);
  c.beginPath();
  c.moveTo(D[4].x, D[4].y);
  for (let i = 5; i < 12; i++) c.lineTo(D[i].x, D[i].y);
  c.stroke();

  // 4. Eyes.
  for (const s of [1, -1]) {
    const x = D[1].x + nx[1] * wid[1] * 0.65 * s, y = D[1].y + ny[1] * wid[1] * 0.65 * s, r = Math.max(1.2, wid[1] * 0.12);
    c.fillStyle = '#151515';
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
}
