// The ink dragon on the About page: flies a big loop, winds itself up into a stack of coils
// (seen from the front, like a coiled rope) at the right of the text column, and falls asleep on top.
// Text flows around it (see text/flow.js). When you arrive by clicking the About koi, it starts
// as that koi and changes into the dragon as the paper slides up beneath it.
// Style: solid ink body, white hatch-mark scales, white eye, red tongue (from the reference recording),
// with horns, a red mane and ridge, whiskers, small clawed legs, gold belly and a red tail tuft. No wings.
import { angDiff, clamp, rand } from '../pond/util.js';
import { buildPath, pointAt } from './path.js';
import { TOP } from '../text/textPage.js';
import { createCat } from './cat.js';
import { ALL, drawKoi, poseKoi } from '../pond/koi.js';

const TAU = Math.PI * 2;
const N = 110; // body segments
const RED = '#c33a2b';
const GOLD = '#b98f3b';
const FIRE = ['#c33a2b', '#e0592a', '#f08a2e', '#f6b13c'];
const FIRE_AT = [0.4, 0.62]; // fire bursts at these points of the flight (0 = start, 1 = end)

const smooth01 = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

const lerp = (a, b, u) => a + (b - a) * u;
const MORPH_S = 1.5; // seconds for the koi to become the dragon

// Body half-width from head (u = 0) to tail (u = 1): a slim neck, fullest in the middle, a long thin tail.
const girth = (u) => 12 * lerp(0.62, 1, smooth01(0, 0.24, u)) * lerp(1, 0.13, smooth01(0.5, 1.04, u));

// Swims from a point through the targets, never turning tighter than radius r, so every bend is graceful
// wherever it starts from. For the last target it only turns until it faces it, then glides in along a
// smooth curve that arrives level, pointing right. If its first turn would take it off a page of width w,
// it turns the other way instead. Returns the points along the way.
function swim(x, y, a, targets, r, w) {
  const step = 6, pts = [];
  let turn = 0;
  const room = (side) => { // space left at the sides by a full circle to that side (1 = clockwise)
    const cx = x - Math.sin(a) * r * 1.4 * side;
    return Math.min(cx, w - cx) - r * 1.4;
  };
  const first = Math.sign(angDiff(Math.atan2(targets[0][1] - y, targets[0][0] - x), a)) || 1;
  let forced = room(first) < 0 && room(-first) > room(first) ? -first : 0;
  const end = targets[targets.length - 1];
  for (const goal of targets) {
    const [tx, ty] = goal;
    const arrived = () => (goal === end ? Math.abs(angDiff(Math.atan2(ty - y, tx - x), a)) < 0.35 : Math.hypot(tx - x, ty - y) < r * 0.8);
    for (let i = 0; i < 500 && !arrived(); i++) {
      const off = angDiff(Math.atan2(ty - y, tx - x), a);
      if (Math.abs(off) < 1 || Math.sign(off) === forced) forced = 0;
      const want = (forced || clamp(off * 1.5, -1, 1)) * (step / r);
      turn += (want - turn) * (12 / r); // the turn itself eases in and out, quicker for tighter turns
      a += turn;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (i % 6 === 5) pts.push([x, y]);
    }
  }
  const reach = Math.hypot(end[0] - x, end[1] - y) * 1.1, x0 = x, y0 = y;
  for (let j = 1; j < 20; j++) {
    const u = j / 20, u2 = u * u, u3 = u2 * u; // Hermite curve: fixes the position and direction at both ends
    pts.push([
      x0 * (2 * u3 - 3 * u2 + 1) + Math.cos(a) * reach * (u3 - 2 * u2 + u) + end[0] * (3 * u2 - 2 * u3) + reach * (u3 - u2),
      y0 * (2 * u3 - 3 * u2 + 1) + Math.sin(a) * reach * (u3 - 2 * u2 + u) + end[1] * (3 * u2 - 2 * u3),
    ]);
  }
  return pts;
}

/**
 * fly:     true = do the flight now; false = start already asleep
 * onSleep: called once when it falls asleep (to hide the Skip button)
 * koi:     the koi it starts as (from the pond), or null to fly in from below the screen
 */
export function createDragon({ fly, onSleep, koi = null }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = {
    state: fly && !reduce ? 'fly' : 'sleep',
    key: '', k: 1, sp: 10, W: [], w: [], // sp: distance between segments; W: full half-widths, w: right now
    path: null, dur: 9, t0: null, u: 0, hd: 0, lastT: 0,
    start: 0, coil: 0, // distances along the path where the head starts, and where the coils begin
    koi: null, spine: null, morph: 1, morphT: null, lift: 0, // morph: 0 = koi, 1 = dragon
    roll: 0, // which way up the head is: 1 facing right, -1 facing left
    P: [], F: [], B: [], // body points, forward directions, directions of the back (the ridge side)
    sparks: [], fired: 0, fireUntil: 0, zs: [], nextZ: 0, sleepObs: null,
    eyeOpen: false, // true while the cat paws at it
    spot: null, // where the cat stops beside the coil
  };
  if (koi && D.state === 'fly') {
    D.koi = koi;
    D.spine = koi.pts.map((p) => [p.x, p.y]);
    D.morph = 0;
  }
  const cat = reduce ? null : createCat(); // no cat with "reduce motion" on
  const FLICK = 15; // the last 15 tail segments flick when the cat wakes it

  // How far tail segment i swings sideways in a flick (0 for the rest of the body).
  const LEGS = [20, 24, 56, 60]; // segments with a leg
  const flickAmp = (i) => Math.max(0, i - (N - FLICK)) * 0.8 * D.k;

  // Height of the ridge along the back at segment i: tallest behind the head.
  const spikeH = (i) => D.k * D.morph * (3.5 + 6.5 * (1 - i / N));
  // 1 for segments already wound into the coil, 0 for those still flying or lying on the ground.
  const coiled = (i) => smooth01(0, 60 * D.k, D.hd - i * D.sp - D.coil);

  // Plan the flight for this page size: a big loop across the screen, then up and round into the coils.
  function build(col, w) {
    const h = window.innerHeight;
    const k = (D.k = clamp(w / 1300, 0.6, 1)); // smaller dragon on small screens
    D.W = Array.from({ length: N }, (_, i) => k * girth(i / (N - 1)));

    // The coils: three flattened loops stacked upwards, a little smaller towards the top.
    // Each loop starts at the front, goes right, round the back, and returns to the front one level up.
    const TURNS = 3, RX = 92 * k, RY = 15 * k, RISE = 64 * k;
    const cx = clamp(col.x + col.w - 66 * k, RX + 14, w - RX - 48 * k);
    const ground = TOP + 126 * k; // where the lowest coil lies
    const coils = [];
    for (let j = 0; j <= 120; j++) {
      const f = j / 120, a = Math.PI / 2 - f * TURNS * TAU, rx = RX * (1 - 0.36 * f);
      coils.push([cx + Math.cos(a) * rx, ground - RY + Math.sin(a) * RY - RISE * (0.72 * f + 0.28 * f * f)]);
    }
    const top = ground - RISE;
    coils.push([cx + 16 * k, top - 7 * k], [cx + 30 * k, top - 12 * k]); // the head rests on the pile

    // The flight there.
    const from = D.spine ?? [[w * 0.55, h + 260]];
    const [x0, y0] = from[0];
    const a0 = D.spine ? Math.atan2(y0 - from[2][1], x0 - from[2][0]) : -Math.PI / 2;
    const flight = swim(x0, y0, a0, [
      [w * 0.24, h * 0.42], [w * 0.42, h * 0.28 + 30], [w * 0.72, h * 0.3], [w * 0.8, h * 0.62],
      [w * 0.5, h * 0.8], [w * 0.2, h * 0.62], [cx - 175 * k, ground + 6 * k],
    ], clamp(Math.min(w, h) * 0.17, 50, 140), w);
    // Keep it below the top bar: anything higher is gently pressed down (eased in, in case the koi starts up there).
    flight.forEach((p, i) => {
      const over = 170 - p[1];
      if (over > 0) p[1] += (over - 60 * (1 - Math.exp(-over / 60))) * smooth01(0, 8, i);
    });
    const landing = [[cx - 175 * k, ground + 6 * k], [cx - 115 * k, ground - 2 * k], [cx - 55 * k, ground + 2 * k]];

    const lead = [...from].reverse(); // the koi's own body is the first stretch of the path
    D.start = buildPath(lead.length > 1 ? lead : [lead[0], lead[0]]).L;
    const coilL = buildPath(coils).L;
    D.path = buildPath([...lead, ...flight, ...landing, ...coils]);
    D.coil = D.path.L - coilL;
    D.sp = (coilL + 165 * k) / (N - 1); // just long enough to leave the tail lying out on the ground
    D.dur = clamp(D.path.L / (430 * k), 8, 10) + (D.koi ? 1.2 : 0); // seconds for the whole flight
    D.top = ground - RISE - 46 * k;
    // The cat stops just right of the coils (kept on screen), walking in from beyond the right edge.
    D.spot = { stop: Math.min(cx + RX + 38 * k, w - 26 * k), start: w + 60 * k, y: ground - 4 * k, k };
    D.sleepObs = null;
  }

  function sleepNow() {
    if (D.state === 'sleep') return;
    D.state = 'sleep';
    D.koi = null;
    D.morph = 1;
    try {
      sessionStorage.setItem('dragonFlown', '1'); // fly only once per visit
    } catch {
      /* private browsing can block storage; then it just flies again next time */
    }
    onSleep?.();
  }

  // Direction the body points at segment i, from its two neighbours.
  function forward(pts, i) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
    const m = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    return [(a[0] - b[0]) / m, (a[1] - b[1]) / m];
  }

  // The koi keeps swimming along the same path, and dissolves into the dragon growing under it.
  function becomeDragon(t, dt, speed) {
    const fish = D.koi;
    // Wait until the rising paper has passed the fish: black ink would not show on dark water.
    if (D.morphT == null && D.lift < pointAt(D.path, D.hd)[1] - 60) D.morphT = t;
    D.morph = D.morphT == null ? 0 : clamp((t - D.morphT) / MORPH_S, 0, 1);
    fish.v = Math.min(speed, fish.base * 4);
    fish.ph += dt * (1 + (6 * fish.v) / fish.len);
    let d = D.hd;
    for (let i = 0; i < ALL; i++) {
      [fish.pts[i].x, fish.pts[i].y] = pointAt(D.path, d);
      d -= i < ALL - 11 ? fish.sp : fish.tsp;
    }
    poseKoi(fish);
    if (D.morph >= 1) D.koi = null;
  }

  function update(t) {
    const dt = clamp(t - (D.lastT || t), 0, 0.05);
    D.lastT = t;
    const k = D.k;

    if (D.state === 'fly') {
      if (D.t0 == null) D.t0 = t;
      D.u = clamp((t - D.t0) / D.dur, 0, 1);
      // Flies in fast (or, as a koi, gathers speed gently), glides, then slows right down as it coils.
      const q = D.koi || D.spine ? 0.05 * D.u + 0.95 * Math.pow(D.u, 1.6) : D.u;
      const before = D.hd;
      D.hd = D.start + (D.path.L - D.start) * (1 - Math.pow(1 - q, 1.5));
      if (D.koi) becomeDragon(t, dt, before ? (D.hd - before) / (dt || 1) : 0);
      if (D.fired < FIRE_AT.length && D.u >= FIRE_AT[D.fired]) {
        D.fired++;
        D.fireUntil = t + 0.55;
      }
      if (D.u >= 1) sleepNow();
    } else {
      D.hd = D.path.L;
    }

    // Body points along the path behind the head, plus a swimming wave that fades out as it lands.
    // While it is still part koi, the body is shorter and thinner: it grows out from under the fish.
    const g = smooth01(0, 1, D.morph);
    const sp = D.sp * lerp(0.12, 1, g);
    D.w = D.W.map((w) => w * lerp(0.45, 1, g));
    const S = [];
    for (let i = 0; i < N; i++) S.push(pointAt(D.path, D.hd - i * sp));
    const amp = D.state === 'fly' ? 9 * k * g * (1 - smooth01(0.6, 0.8, D.u)) : 0;
    D.P = S.map((p, i) => {
      const [fx, fy] = forward(S, i);
      const off = amp * Math.sin(t * 4.5 - i * 0.16) * (0.25 + (0.75 * i) / N);
      return [p[0] - fy * off, p[1] + fx * off];
    });
    const P = D.P;
    D.F = P.map((_, i) => forward(P, i));
    // The back always faces up the screen. Going straight up or down we see the dragon from above,
    // so this shrinks to nothing and comes out the other side: the body rolls over as it turns.
    D.B = D.F.map(([fx, fy]) => {
      const r = clamp(fx * 2.2, -1, 1);
      return [fy * r, -fx * r];
    });
    const fx0 = D.F[0][0];
    if (!D.roll) D.roll = fx0 < 0 ? -1 : 1;
    if (Math.abs(fx0) > 0.2) D.roll += (Math.sign(fx0) - D.roll) * Math.min(1, dt * 9);

    // Fire sparks from the mouth during a burst; they slow down, drift up and fade.
    if (D.state === 'fly' && t < D.fireUntil) {
      const [fx, fy] = D.F[0], nx = -fy, ny = fx;
      const mx = P[0][0] + fx * 30 * k, my = P[0][1] + fy * 30 * k;
      for (let j = 0; j < 90 * dt + Math.random(); j++) {
        const sp = rand(180, 340) * k, side = rand(-70, 70) * k, life = rand(0.6, 1.1);
        D.sparks.push({ x: mx, y: my, vx: fx * sp + nx * side, vy: fy * sp + ny * side, life, max: life, s: rand(3, 7) * k, col: FIRE[Math.floor(Math.random() * FIRE.length)], a: rand(0, TAU), va: rand(-4, 4) });
      }
    }
    for (const s of D.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 1.6 * dt;
      s.vy = s.vy * (1 - 1.6 * dt) - 25 * k * dt;
      s.a += s.va * dt;
      s.life -= dt;
    }
    D.sparks = D.sparks.filter((s) => s.life > 0);

    // Sleeping: little "z"s float up from the head.
    if (D.state === 'sleep' && !reduce && t > D.nextZ) {
      D.nextZ = t + 1.8;
      D.zs.push({ x: P[0][0] + 30 * k, y: P[0][1] - 22 * k, t0: t });
    }
    D.zs = D.zs.filter((z) => t - z.t0 < 2.6);

    if (cat && D.state === 'sleep') {
      cat.update(t, dt, D.spot);
      D.eyeOpen = cat.disturbing(t);
    }
  }

  // Circles the text must keep out of. Once asleep they are worked out once and never change,
  // so the text stays perfectly still (br = extra room for the breathing).
  function makeObstacles(br) {
    const { P, F, B, w, k } = D, m = 7 * k + 4, obs = [];
    for (let i = 0; i < N; i++) {
      const h = spikeH(i) * 0.5;
      obs.push({ x: P[i][0] + B[i][0] * h, y: P[i][1] + B[i][1] * h, r: w[i] * br + h + m + (cat ? flickAmp(i) : 0) });
    }
    obs.push({ x: P[0][0] + F[0][0] * 14 * k, y: P[0][1] + F[0][1] * 14 * k, r: 32 * k * D.morph + m }); // head, horns, mane
    for (const i of LEGS) {
      const r = 15 * k * D.morph * (1 - coiled(i));
      if (r > 1) obs.push({ x: P[i][0] - B[i][0] * (w[i] + r * 0.7), y: P[i][1] - B[i][1] * (w[i] + r * 0.7), r: r + m });
    }
    // The cat's spot is kept clear from the start, so its visits never push the text.
    if (cat) { const s = D.spot; obs.push({ x0: s.stop - 44 * k, y0: s.y - 30 * k, x1: s.start, y1: s.y + 18 * k }); }
    if (D.lift) for (const o of obs) if (o.r != null) o.y -= D.lift; // the text is still sliding up with the paper
    return obs;
  }

  // lift: how far the paper still has to slide up (0 once the page is in place).
  function obstacles(t, col, w, lift = 0) {
    D.lift = lift;
    // Width only: phones change the height when the address bar hides, which must not re-plan the flight.
    const key = `${w}|${col.x}|${col.w}`;
    if (key !== D.key) {
      D.key = key;
      build(col, w);
    }
    update(t);
    if (D.state === 'sleep') return (D.sleepObs ??= makeObstacles(1.05));
    return makeObstacles(1);
  }

  // ---------- drawing ----------

  function spike(c, i, br) {
    const { P, F, B, w } = D, [fx, fy] = F[i], [bx, by] = B[i], r = w[i] * br, h = spikeH(i);
    const mx = P[i][0] + bx * r * 0.8, my = P[i][1] + by * r * 0.8, half = D.k * 5;
    c.fillStyle = RED;
    c.beginPath();
    c.moveTo(mx + fx * half, my + fy * half);
    c.quadraticCurveTo(mx + bx * h * 0.9, my + by * h * 0.9, mx + bx * h - fx * half * 2, my + by * h - fy * half * 2); // tip leans back
    c.lineTo(mx - fx * half, my - fy * half);
    c.fill();
  }

  // A small clawed leg on the belly side. In flight the legs paddle; they tuck away as it coils up.
  function leg(c, i, t, ink, phase) {
    const size = D.k * D.morph * (1 - coiled(i));
    if (size < 0.05) return;
    const { P, F, B, w } = D, side = F[i][0] < 0 ? -1 : 1;
    const flat = Math.max(0.35, Math.hypot(B[i][0], B[i][1])); // shorter while the body is rolling over
    c.save();
    c.translate(P[i][0] - B[i][0] * w[i] * 0.6, P[i][1] - B[i][1] * w[i] * 0.6);
    c.rotate(Math.atan2(F[i][1], F[i][0]));
    c.scale(size, size * side * flat); // now +x is forward and +y is the belly side
    const swing = 0.7 + Math.sin(t * 5 + phase) * 0.4;
    const kx = -Math.cos(swing) * 15, ky = Math.sin(swing) * 15 + 3, fx = kx + 8, fy = ky + 9;
    c.strokeStyle = ink;
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(kx, ky);
    c.stroke();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(kx, ky);
    c.lineTo(fx, fy);
    c.stroke();
    claws(c, fx, fy, 0.5);
    c.restore();
  }

  function claws(c, x, y, a) {
    c.lineWidth = 1.7;
    c.beginPath();
    for (const q of [-0.6, 0, 0.6]) {
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a + q) * 6, y + Math.sin(a + q) * 6 - 1, x + Math.cos(a + q + 0.4) * 8, y + Math.sin(a + q + 0.4) * 8);
    }
    c.stroke();
  }

  // One piece of the body (segments a..b, a nearer the head). Pieces are drawn tail-first, so each lies
  // over the ones behind it. In the coils that is also bottom-first, which is what stacks them up.
  // A thin paper-coloured edge around each piece keeps the coils readable as separate ropes.
  function chunk(c, a, b, br, t, ink, paper) {
    const { P, F, B, w, k } = D;
    const end = Math.min(N - 1, b + 2); // overlap the piece behind, so no seam shows
    for (let i = a; i <= b; i++) {
      const leg4 = LEGS.indexOf(i);
      if (leg4 >= 0) leg(c, i, t, ink, leg4 * 1.7);
    }
    const tube = (from, to, extra, colour) => {
      c.strokeStyle = colour;
      for (let i = from; i < to; i++) {
        c.lineWidth = (w[i] + w[i + 1]) * br + extra;
        c.beginPath();
        c.moveTo(P[i][0], P[i][1]);
        c.lineTo(P[i + 1][0], P[i + 1][1]);
        c.stroke();
      }
    };
    tube(a, Math.min(N - 1, b), 2.6 * k, paper);
    for (let i = a; i <= end; i++) if (i >= 3 && i < N - 5 && i % 2 === 0) spike(c, i, br);
    tube(a, end, 0, ink);

    for (let i = Math.max(a, 3); i <= Math.min(end, N - 8); i++) {
      const [fx, fy] = F[i], [bx, by] = B[i], r = w[i] * br, [x, y] = P[i];
      // Gold belly plates, on the side away from the ridge.
      const show = Math.hypot(bx, by);
      if (show > 0.3) {
        c.strokeStyle = GOLD;
        c.lineWidth = r * 0.34 * show;
        c.beginPath();
        c.moveTo(x - bx * r * 0.66 + fx * D.sp * 0.22, y - by * r * 0.66 + fy * D.sp * 0.22);
        c.lineTo(x - bx * r * 0.66 - fx * D.sp * 0.22, y - by * r * 0.66 - fy * D.sp * 0.22);
        c.stroke();
      }
      // White hatch-mark scales: a chevron on every segment.
      const nx = -fy, ny = fx, ox = x + bx * r * 0.2, oy = y + by * r * 0.2;
      c.strokeStyle = paper;
      c.globalAlpha = 0.55 * D.morph;
      c.lineWidth = 1.1 * k;
      c.beginPath();
      c.moveTo(ox - nx * r * 0.42 + fx * r * 0.12, oy - ny * r * 0.42 + fy * r * 0.12);
      c.lineTo(ox - fx * r * 0.28, oy - fy * r * 0.28);
      c.lineTo(ox + nx * r * 0.42 + fx * r * 0.12, oy + ny * r * 0.42 + fy * r * 0.12);
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  // Red flame tuft at the tip of the tail.
  function tailTuft(c, t) {
    const i = N - 1, { P, F } = D, k = D.k * D.morph, [fx, fy] = F[i], nx = -fy, ny = fx;
    const speed = D.state === 'sleep' ? 1.5 : 6;
    c.fillStyle = RED;
    for (const j of [-1, 0, 1]) {
      const wob = Math.sin(t * speed + j) * 3 * k;
      c.beginPath();
      c.moveTo(P[i][0] + nx * 3 * k, P[i][1] + ny * 3 * k);
      c.quadraticCurveTo(P[i][0] - fx * 10 * k + nx * j * 6 * k, P[i][1] - fy * 10 * k + ny * j * 6 * k, P[i][0] - fx * 22 * k + nx * (j * 9 * k + wob), P[i][1] - fy * 22 * k + ny * (j * 9 * k + wob));
      c.lineTo(P[i][0] - nx * 3 * k, P[i][1] - ny * 3 * k);
      c.fill();
    }
  }

  // The head, drawn in its own little coordinate system: +x points forward, -y is the back (horns).
  function head(c, t, ink, paper) {
    const { P, F, k } = D, [fx, fy] = F[0];
    const sleep = D.state === 'sleep';
    const rest = sleep ? 1 : smooth01(0.96, 1, D.u);
    const fire = !sleep && t < D.fireUntil;
    const open = sleep ? 0 : fire ? 7 : 2.5 + Math.sin(t * 3) * 1.5; // jaw opening
    c.save();
    c.translate(P[0][0], P[0][1]);
    c.rotate(Math.atan2(fy, fx));
    // Flip over quickly when it turns round, and grow in as the koi changes.
    const s = k * 1.25 * lerp(0.35, 1, smooth01(0, 1, D.morph));
    c.scale(s, s * (D.roll < 0 ? Math.min(-0.3, D.roll) : Math.max(0.3, D.roll)));

    // Asleep: two front paws tucked under the chin.
    if (rest > 0) {
      c.strokeStyle = ink;
      for (const x of [6, 21]) {
        c.lineWidth = 6 * rest;
        c.beginPath();
        c.moveTo(x - 8, 13);
        c.lineTo(x + 2, 14);
        c.stroke();
        if (rest === 1) claws(c, x + 2, 14, 0.3);
      }
    }

    // Mane: red flames streaming back.
    c.fillStyle = RED;
    for (let j = 0; j < 6; j++) {
      const yy = -10 + j * 4.5, wob = sleep ? Math.sin(t * 1.2 + j) : Math.sin(t * 5 + j) * 2.5, len = 26 + (j % 2) * 8;
      c.beginPath();
      c.moveTo(-2, yy - 3);
      c.quadraticCurveTo(-14, yy * 1.3 - 4 + wob, -len, yy * 1.5 + wob);
      c.quadraticCurveTo(-14, yy * 1.3 + 4 + wob, -4, yy + 3);
      c.fill();
    }
    // The skull and long snout in one shape, with a heavy brow, a nostril bump and a lower jaw.
    // It is drawn first as a paper-coloured edge, then as ink, so it stands out from the body behind it.
    const skull = new Path2D('M-14 -7 C-8 -14 2 -15 9 -10 C13 -7 17 -6 23 -7 C29 -11 36 -9 38 -3 C39 1 36 4 31 3 C24 2 18 3 13 5 C8 10 -4 12 -13 9 Z');
    const jaw = new Path2D(`M2 6 C12 7 20 ${5 + open} 31 ${5 + open} C33 ${8 + open} 26 ${11 + open} 18 ${11 + open} C10 13 2 13 -6 10 Z`);
    const horns = new Path2D('M-3 -11 C-12 -21 -24 -25 -38 -24 M-17 -20 C-21 -25 -23 -29 -23 -34 M3 -11 C-8 -16 -20 -17 -31 -14');
    c.lineCap = 'round';
    for (const [colour, extra] of [[paper, 3], [ink, 0]]) {
      c.strokeStyle = c.fillStyle = colour;
      c.lineWidth = 3.4 + extra;
      c.stroke(horns);
      c.lineWidth = extra;
      for (const part of [jaw, skull]) {
        if (extra) c.stroke(part);
        c.fill(part);
      }
    }
    // A short red beard, and one small fang.
    c.fillStyle = RED;
    c.beginPath();
    c.moveTo(12, 11 + open * 0.6);
    c.quadraticCurveTo(8, 19 + open, -2, 22 + open);
    c.quadraticCurveTo(2, 15 + open, 2, 11 + open * 0.3);
    c.fill();
    c.fillStyle = paper;
    c.beginPath();
    c.moveTo(25, 2.5);
    c.lineTo(28.5, 2.8);
    c.lineTo(27, 7);
    c.fill();
    // Red forked tongue when the mouth is open.
    if (open > 3) {
      c.strokeStyle = RED;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(8, 6.5);
      c.lineTo(31, 6.5 + open * 0.55);
      c.lineTo(35, 4 + open * 0.55);
      c.moveTo(31, 6.5 + open * 0.55);
      c.lineTo(35, 9 + open * 0.55);
      c.stroke();
    }
    // Hatch marks on the skull, nostril, red brow.
    c.strokeStyle = paper;
    c.globalAlpha = 0.6;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(-10, -4);
    c.lineTo(-6, 0);
    c.lineTo(-10, 4);
    c.moveTo(18, -4);
    c.lineTo(22, -1);
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = paper;
    c.beginPath();
    c.arc(33, -4.5, 1.5, 0, TAU);
    c.fill();
    c.strokeStyle = RED;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(7, -3, 6.5, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    // Eye: a white almond with an ink pupil, or a closed curve when asleep.
    if (!sleep || D.eyeOpen) {
      c.fillStyle = paper;
      c.beginPath();
      c.ellipse(7, -2.5, 4.6, 3.2, 0, 0, TAU);
      c.fill();
      c.fillStyle = ink;
      c.beginPath();
      c.ellipse(8, -2.5, 1.2, 2.7, 0, 0, TAU);
      c.fill();
    } else {
      c.strokeStyle = paper;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(7, -4, 3.8, 0.25, Math.PI - 0.25);
      c.stroke();
    }
    // Long red whiskers, waving.
    c.strokeStyle = RED;
    c.lineWidth = 1.4;
    const wave = sleep ? 1.2 : 3.5;
    for (const s of [-1, 1]) {
      c.beginPath();
      for (let q = 0; q <= 36; q++) {
        const d = q * 2, x = 34 - d, y = s * (3 + d * 0.28) + Math.sin(t * wave - d * 0.09 + s) * d * 0.12;
        if (q) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.restore();
  }

  function draw(c, t, colors) {
    if (!D.P.length) return;
    if (D.morph > 0) drawDragon(c, t, colors);
    if (D.koi) {
      c.save();
      c.globalAlpha = 1 - smooth01(0.15, 0.85, D.morph);
      drawKoi(c, D.koi, t);
      c.restore();
    }
  }

  function drawDragon(c, t, colors) {
    if (reduce) t = 0; // hold the mane, whiskers and tail still
    const ink = colors.ink, paper = colors.paper;
    const br = D.state === 'sleep' && !reduce ? 1 + 0.035 * Math.sin(t * 1.7) : 1; // slow breathing
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';

    // Tail flick while the cat paws: shift the tail sideways for drawing only (the text doesn't move).
    const restP = D.P;
    if (D.eyeOpen) {
      D.P = restP.map((p, i) => {
        const a = Math.sin(t * 16 + i * 0.6) * flickAmp(i);
        return [p[0] - D.F[i][1] * a, p[1] + D.F[i][0] * a];
      });
    }
    tailTuft(c, t);
    for (let b = N - 1; b > 0; b -= 5) chunk(c, Math.max(0, b - 5), b, br, t, ink, paper);
    head(c, t, ink, paper);
    D.P = restP;

    // A red "!" just above the head when the cat wakes it.
    if (D.eyeOpen) {
      c.fillStyle = RED;
      c.font = `${Math.round(40 * D.k)}px "Instrument Serif", Georgia, serif`;
      c.textAlign = 'center';
      c.fillText('!', D.P[0][0] - 6 * D.k, D.top);
    }
    if (cat && D.state === 'sleep') cat.draw(c, t, D.spot);

    for (const s of D.sparks) {
      c.globalAlpha = s.life / s.max;
      c.fillStyle = s.col;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.a);
      c.beginPath();
      c.moveTo(0, -s.s);
      c.lineTo(s.s * 0.6, 0);
      c.lineTo(0, s.s);
      c.lineTo(-s.s * 0.6, 0);
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;

    for (const z of D.zs) {
      const a = (t - z.t0) / 2.6;
      c.globalAlpha = Math.sin(Math.PI * a) * 0.7;
      c.fillStyle = ink;
      c.font = `italic ${Math.round((11 + a * 9) * D.k)}px "Instrument Serif", Georgia, serif`;
      c.fillText('z', z.x + Math.sin(a * 4) * 4 * D.k, z.y - a * 36 * D.k);
    }
    c.globalAlpha = 1;
    c.restore();
  }

  return {
    obstacles,
    draw,
    skip: sleepNow,
    get flying() {
      return D.state === 'fly';
    },
  };
}
